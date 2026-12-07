import time
from contextlib import asynccontextmanager
from typing import Any

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from neo4j.exceptions import AuthError, CypherSyntaxError, Neo4jError, ServiceUnavailable

from backend.answer_service import generate_answer
from backend.config import get_settings
from backend.cypher_generator import generate_cypher_plan, repair_cypher_plan
from backend.cypher_validator import validate_cypher
from backend.database import close_driver, execute_read_query, init_driver, verify_neo4j_connection
from backend.graph_builder import build_graph_payload, sanitize_raw_data
from backend.groq_service import GroqServiceError
from backend.schemas import ChatRequest, ChatResponse, HealthResponse
from backend.templates import match_mandatory_template

settings = get_settings()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_driver(settings)
    yield
    close_driver()


app = FastAPI(
    title="Sparepart GraphRAG Backend",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization"],
)


@app.get("/api/health", response_model=HealthResponse)
def health_check() -> HealthResponse:
    neo4j_ok, neo4j_status = verify_neo4j_connection(settings)
    groq_configured = (
        bool(settings.groq_api_key)
        and settings.groq_api_key != "isi_api_key_baru_di_lokal"
    )
    return HealthResponse(
        api="ok",
        neo4j="connected" if neo4j_ok else "disconnected",
        groq="configured" if groq_configured else "not_configured",
        model=settings.groq_model,
        detail=None if neo4j_ok else neo4j_status,
    )


@app.get("/api/health/neo4j")
def health_neo4j() -> dict[str, Any]:
    ok, status = verify_neo4j_connection(settings)
    return {"connected": ok, "status": status}


def _format_runnable_cypher(cypher: str, parameters: dict[str, Any]) -> str:
    """Substitute $param placeholders with JSON literals so the displayed Cypher is runnable in Neo4j."""
    if not cypher or not parameters:
        return cypher
    import json
    import re

    def _replace(match: re.Match[str]) -> str:
        key = match.group(1)
        if key in parameters:
            return json.dumps(parameters[key], ensure_ascii=False)
        return match.group(0)

    return re.sub(r"\$([A-Za-z_][A-Za-z0-9_]*)", _replace, cypher)


def _error_response(message: str, error_code: str, mode: str = "free") -> ChatResponse:
    return ChatResponse(
        success=False,
        answer=message,
        error=message,
        cypher=None,
        parameters={},
        raw_data=[],
        metadata={"error_code": error_code, "mode": mode, "model": settings.groq_model},
    )


@app.post("/api/chat", response_model=ChatResponse)
def chat_endpoint(req: ChatRequest) -> ChatResponse:
    start_ms = time.perf_counter()
    user_text = req.get_user_text()
    if not user_text:
        return _error_response("Pertanyaan tidak boleh kosong.", "EMPTY_QUESTION", req.mode)

    hop_label = "Text-to-Cypher"
    gds_badges: list[str] = []
    intent = "general_graph_query"
    cypher = ""
    parameters: dict[str, Any] = {}

    # 1. Template or Free Text-to-Cypher
    template = match_mandatory_template(user_text) if req.mode == "template" else None
    if template is not None:
        intent = template.intent
        cypher = template.cypher
        parameters = template.parameters
        hop_label = template.hop_label
        gds_badges = template.gds_badges
    else:
        try:
            plan = generate_cypher_plan(settings, user_text, req.history)
        except GroqServiceError as exc:
            return _error_response(exc.user_message, exc.code, req.mode)

        intent = plan.intent
        if intent == "needs_clarification" and plan.clarification:
            return ChatResponse(
                success=True,
                answer=plan.clarification,
                follow_up=plan.clarification,
                hopLabel="Klarifikasi",
                metadata={"mode": req.mode, "model": settings.groq_model, "query_valid": False},
            )
        if intent == "out_of_scope":
            return ChatResponse(
                success=True,
                answer=(
                    "Maaf, pertanyaan tersebut berada di luar cakupan data graf sparepart "
                    "(komponen, model, merek, pemasok, dan bengkel)."
                ),
                hopLabel="Out of Scope",
                metadata={"mode": req.mode, "model": settings.groq_model, "query_valid": False},
            )
        cypher = plan.cypher
        parameters = plan.parameters

    # 2. Validate Cypher
    validation = validate_cypher(cypher)
    if not validation.is_valid:
        return _error_response(
            f"Query tidak dapat dijalankan karena alasan keamanan: {validation.reason}",
            "CYPHER_VALIDATION_FAILED",
            req.mode,
        )
    validated_cypher = validation.cypher

    # 3. Execute read-only query (with 1-shot repair on CypherSyntaxError)
    try:
        records = execute_read_query(settings, validated_cypher, parameters)
    except CypherSyntaxError as exc:
        try:
            repaired = repair_cypher_plan(
                settings, user_text, validated_cypher, str(exc.message or "Syntax error")
            )
            re_val = validate_cypher(repaired.cypher)
            if not re_val.is_valid:
                return _error_response(
                    "Query perbaikan tidak lolos validasi keamanan.",
                    "CYPHER_REPAIR_VALIDATION_FAILED",
                    req.mode,
                )
            validated_cypher = re_val.cypher
            parameters = repaired.parameters
            records = execute_read_query(settings, validated_cypher, parameters)
        except Exception:
            return _error_response(
                "Terjadi kesalahan sintaks pada query database. Silakan ubah kalimat pertanyaan Anda.",
                "CYPHER_SYNTAX_ERROR",
                req.mode,
            )
    except AuthError:
        return _error_response(
            "Autentikasi Neo4j gagal. Periksa username/password di .env.",
            "NEO4J_AUTH_ERROR",
            req.mode,
        )
    except ServiceUnavailable:
        return _error_response(
            "Maaf, database belum dapat dihubungi. Periksa status Neo4j Desktop.",
            "NEO4J_CONNECTION_ERROR",
            req.mode,
        )
    except Neo4jError:
        return _error_response(
            "Terjadi kesalahan saat membaca data dari Neo4j.",
            "NEO4J_QUERY_ERROR",
            req.mode,
        )

    raw_data = sanitize_raw_data(records)
    graph_payload = build_graph_payload(raw_data)
    answer = generate_answer(settings, user_text, intent, raw_data)
    elapsed_ms = int((time.perf_counter() - start_ms) * 1000)

    return ChatResponse(
        success=True,
        answer=answer,
        cypher=_format_runnable_cypher(validated_cypher, parameters),
        parameters=parameters,
        raw_data=raw_data,
        graph=graph_payload,
        hopLabel=hop_label,
        gdsBadges=gds_badges,
        highlightedNodeIds=[n.id for n in graph_payload.nodes[:10]],
        focusNodeId=graph_payload.nodes[0].id if graph_payload.nodes else None,
        metadata={
            "mode": req.mode,
            "model": settings.groq_model,
            "row_count": len(raw_data),
            "execution_ms": elapsed_ms,
            "query_valid": True,
            "data_found": len(raw_data) > 0,
        },
    )
