import json
from dataclasses import dataclass
from typing import Any

from backend.config import Settings
from backend.groq_service import call_groq_json
from backend.prompts import TEXT_TO_CYPHER_SYSTEM_PROMPT
from backend.schemas import HistoryItem


@dataclass
class CypherPlan:
    intent: str
    cypher: str
    parameters: dict[str, Any]
    clarification: str | None = None
    explanation: str | None = None


def generate_cypher_plan(
    settings: Settings,
    question: str,
    history: list[HistoryItem],
) -> CypherPlan:
    """Translate user question into a structured read-only Cypher plan."""
    history_lines = [
        f"{item.role}: {item.content}" for item in history[-6:] if item.content.strip()
    ]
    history_block = "\n".join(history_lines) if history_lines else "(tidak ada)"

    user_prompt = (
        f"Riwayat percakapan singkat:\n{history_block}\n\n"
        f"Pertanyaan pengguna saat ini:\n{question}"
    )

    data = call_groq_json(
        settings=settings,
        system_prompt=TEXT_TO_CYPHER_SYSTEM_PROMPT,
        user_prompt=user_prompt,
        temperature=0.0,
    )

    return CypherPlan(
        intent=str(data.get("intent") or "general_graph_query"),
        cypher=str(data.get("cypher") or "").strip(),
        parameters=data.get("parameters") if isinstance(data.get("parameters"), dict) else {},
        clarification=data.get("clarification"),
        explanation=data.get("explanation"),
    )


def repair_cypher_plan(
    settings: Settings,
    question: str,
    failed_cypher: str,
    sanitized_error: str,
) -> CypherPlan:
    """Attempt one-shot repair of a failed Cypher query."""
    user_prompt = (
        f"Pertanyaan pengguna: {question}\n"
        f"Query Cypher sebelumnya gagal:\n{failed_cypher}\n\n"
        f"Error (disanitasi): {sanitized_error}\n\n"
        "Perbaiki query Cypher agar valid, READ-ONLY, memakai parameter, dan memiliki LIMIT <= 25. "
        "Keluarkan JSON sesuai format."
    )
    data = call_groq_json(
        settings=settings,
        system_prompt=TEXT_TO_CYPHER_SYSTEM_PROMPT,
        user_prompt=user_prompt,
        temperature=0.0,
    )
    return CypherPlan(
        intent=str(data.get("intent") or "general_graph_query"),
        cypher=str(data.get("cypher") or "").strip(),
        parameters=data.get("parameters") if isinstance(data.get("parameters"), dict) else {},
        clarification=data.get("clarification"),
        explanation=data.get("explanation"),
    )
