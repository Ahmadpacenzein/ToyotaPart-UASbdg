import json
from typing import Any

from backend.config import Settings
from backend.groq_service import GroqServiceError, call_groq_text
from backend.prompts import ANSWER_SYSTEM_PROMPT


def _deterministic_fallback(raw_data: list[dict[str, Any]]) -> str:
    if not raw_data:
        return "Maaf, barang atau data yang Anda cari tidak ditemukan di database."
    items: list[str] = []
    for row in raw_data[:5]:
        name = row.get("nama") or row.get("name") or row.get("label") or row.get("komponen")
        code = row.get("kode_part") or row.get("kode") or row.get("id")
        if name and code:
            items.append(f"- {name} (Kode: {code})")
        elif name:
            items.append(f"- {name}")
        else:
            items.append(f"- {json.dumps(row, ensure_ascii=False)}")
    return "Barang ditemukan di database:\n" + "\n".join(items)


def generate_answer(
    settings: Settings,
    question: str,
    intent: str,
    raw_data: list[dict[str, Any]],
) -> str:
    """Summarize Neo4j query results using Groq LLM with deterministic fallback."""
    if not raw_data:
        return "Maaf, barang atau data yang Anda cari tidak ditemukan di database."

    user_prompt = (
        f"Pertanyaan pengguna: {question}\n"
        f"Intent: {intent}\n"
        f"Raw data dari Neo4j (maksimal 25 baris):\n"
        f"{json.dumps(raw_data[:25], ensure_ascii=False)}"
    )

    try:
        answer = call_groq_text(
            settings=settings,
            system_prompt=ANSWER_SYSTEM_PROMPT,
            user_prompt=user_prompt,
            temperature=0.2,
        )
        return answer or _deterministic_fallback(raw_data)
    except GroqServiceError:
        return _deterministic_fallback(raw_data)
