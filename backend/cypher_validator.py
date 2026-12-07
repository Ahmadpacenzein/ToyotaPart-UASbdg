import re
from dataclasses import dataclass

FORBIDDEN_KEYWORDS = {
    "CREATE",
    "MERGE",
    "SET",
    "DELETE",
    "DETACH",
    "REMOVE",
    "DROP",
    "ALTER",
    "FOREACH",
    "CALL",
    "USE",
    "SHOW",
    "TERMINATE",
    "GRANT",
    "DENY",
    "REVOKE",
}

FORBIDDEN_PHRASES = [
    re.compile(r"\bLOAD\s+CSV\b", re.IGNORECASE),
    re.compile(r"\bDETACH\s+DELETE\b", re.IGNORECASE),
]

MAX_LIMIT = 25


@dataclass
class ValidationResult:
    is_valid: bool
    cypher: str
    reason: str | None = None


def _strip_comments_and_strings(cypher: str) -> str:
    """Remove Cypher comments and string literals before keyword/semicolon checks."""
    out: list[str] = []
    i = 0
    n = len(cypher)
    while i < n:
        ch = cypher[i]
        # Line comment //
        if ch == "/" and i + 1 < n and cypher[i + 1] == "/":
            i += 2
            while i < n and cypher[i] != "\n":
                i += 1
            out.append(" ")
            continue
        # Block comment /* ... */
        if ch == "/" and i + 1 < n and cypher[i + 1] == "*":
            i += 2
            while i + 1 < n and not (cypher[i] == "*" and cypher[i + 1] == "/"):
                i += 1
            i += 2
            out.append(" ")
            continue
        # Single or double quoted string
        if ch in ("'", '"'):
            quote = ch
            i += 1
            while i < n:
                if cypher[i] == "\\" and i + 1 < n:
                    i += 2
                    continue
                if cypher[i] == quote:
                    i += 1
                    break
                i += 1
            out.append(" '' ")
            continue
        # Backticked identifier
        if ch == "`":
            i += 1
            while i < n:
                if cypher[i] == "`":
                    i += 1
                    break
                i += 1
            out.append(" `id` ")
            continue
        out.append(ch)
        i += 1
    return "".join(out)


def validate_cypher(cypher: str) -> ValidationResult:
    """Validate that a Cypher query is a single read-only statement with LIMIT <= 25."""
    if not cypher or not cypher.strip():
        return ValidationResult(False, "", "Query Cypher kosong.")

    cleaned = cypher.strip()
    # Allow a single trailing semicolon, strip it for uniformity
    if cleaned.endswith(";"):
        cleaned = cleaned[:-1].strip()

    stripped = _strip_comments_and_strings(cleaned)

    # Reject multi-statement
    if ";" in stripped:
        return ValidationResult(False, cleaned, "Hanya satu statement Cypher yang diizinkan.")

    # Reject forbidden phrases
    for pattern in FORBIDDEN_PHRASES:
        if pattern.search(stripped):
            return ValidationResult(False, cleaned, "Query mengandung operasi yang dilarang.")

    # Reject forbidden keywords
    tokens = set(re.findall(r"\b[A-Za-z_]+\b", stripped.upper()))
    found_forbidden = tokens.intersection(FORBIDDEN_KEYWORDS)
    if found_forbidden:
        return ValidationResult(
            False,
            cleaned,
            f"Operasi write/admin tidak diizinkan: {', '.join(sorted(found_forbidden))}.",
        )

    # Must contain RETURN and a read clause
    if "RETURN" not in tokens:
        return ValidationResult(False, cleaned, "Query baca harus memiliki klausa RETURN.")

    if not tokens.intersection({"MATCH", "OPTIONAL", "WITH", "UNWIND"}):
        return ValidationResult(False, cleaned, "Query harus diawali operasi baca yang valid.")

    # Enforce LIMIT <= 25
    limit_match = re.search(r"\bLIMIT\s+(\d+)\s*$", stripped, re.IGNORECASE)
    if limit_match:
        limit_val = int(limit_match.group(1))
        if limit_val > MAX_LIMIT:
            cleaned = re.sub(
                r"\bLIMIT\s+\d+\s*$",
                f"LIMIT {MAX_LIMIT}",
                cleaned,
                flags=re.IGNORECASE,
            )
    else:
        cleaned = f"{cleaned}\nLIMIT {MAX_LIMIT}"

    return ValidationResult(True, cleaned, None)
