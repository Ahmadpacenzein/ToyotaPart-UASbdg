import json
from typing import Any
from groq import Groq, APIConnectionError, APIStatusError, AuthenticationError, RateLimitError, APITimeoutError

from backend.config import Settings


class GroqServiceError(Exception):
    def __init__(self, code: str, user_message: str):
        super().__init__(user_message)
        self.code = code
        self.user_message = user_message


def get_groq_client(settings: Settings) -> Groq:
    if not settings.groq_api_key or settings.groq_api_key == "isi_api_key_baru_di_lokal":
        raise GroqServiceError(
            "GROQ_NOT_CONFIGURED",
            "GROQ_API_KEY belum dikonfigurasi di file .env lokal.",
        )
    return Groq(api_key=settings.groq_api_key, timeout=20.0)


def call_groq_json(
    settings: Settings,
    system_prompt: str,
    user_prompt: str,
    temperature: float = 0.0,
) -> dict[str, Any]:
    """Call Groq chat completions with JSON object response format."""
    client = get_groq_client(settings)
    try:
        response = client.chat.completions.create(
            model=settings.groq_model,
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
            temperature=temperature,
            response_format={"type": "json_object"},
        )
        content = response.choices[0].message.content or "{}"
        return json.loads(content)
    except AuthenticationError as exc:
        raise GroqServiceError(
            "GROQ_AUTH_ERROR",
            "GROQ_API_KEY tidak valid. Periksa kembali key di .env lokal.",
        ) from exc
    except RateLimitError as exc:
        raise GroqServiceError(
            "GROQ_RATE_LIMIT",
            "Batas penggunaan Groq API tercapai. Silakan coba beberapa saat lagi.",
        ) from exc
    except APITimeoutError as exc:
        raise GroqServiceError(
            "GROQ_TIMEOUT",
            "Permintaan ke Groq API melebihi batas waktu. Silakan coba lagi.",
        ) from exc
    except (APIConnectionError, APIStatusError) as exc:
        raise GroqServiceError(
            "GROQ_API_ERROR",
            "Layanan Groq API sedang tidak tersedia atau model tidak dapat diakses.",
        ) from exc
    except json.JSONDecodeError as exc:
        raise GroqServiceError(
            "LLM_INVALID_JSON",
            "Keluaran model AI tidak valid. Silakan ulangi pertanyaan Anda.",
        ) from exc


def call_groq_text(
    settings: Settings,
    system_prompt: str,
    user_prompt: str,
    temperature: float = 0.2,
) -> str:
    """Call Groq chat completions for natural language answer generation."""
    client = get_groq_client(settings)
    try:
        response = client.chat.completions.create(
            model=settings.groq_model,
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
            temperature=temperature,
        )
        return (response.choices[0].message.content or "").strip()
    except AuthenticationError as exc:
        raise GroqServiceError("GROQ_AUTH_ERROR", "GROQ_API_KEY tidak valid.") from exc
    except RateLimitError as exc:
        raise GroqServiceError("GROQ_RATE_LIMIT", "Batas penggunaan Groq API tercapai.") from exc
    except APITimeoutError as exc:
        raise GroqServiceError("GROQ_TIMEOUT", "Permintaan ke Groq API timeout.") from exc
    except (APIConnectionError, APIStatusError) as exc:
        raise GroqServiceError("GROQ_API_ERROR", "Gagal menghubungi Groq API.") from exc
