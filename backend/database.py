import logging
from typing import Any
from neo4j import Driver, GraphDatabase
from neo4j.exceptions import AuthError, Neo4jError, ServiceUnavailable

from backend.config import Settings

logger = logging.getLogger(__name__)

_driver: Driver | None = None


def init_driver(settings: Settings) -> Driver | None:
    """Initialize the singleton Neo4j driver."""
    global _driver
    if _driver is not None:
        return _driver
    if not settings.neo4j_uri or not settings.neo4j_username or not settings.neo4j_password:
        logger.warning("Neo4j credentials are incomplete; driver not initialized.")
        return None
    _driver = GraphDatabase.driver(
        settings.neo4j_uri,
        auth=(settings.neo4j_username, settings.neo4j_password),
    )
    return _driver


def close_driver() -> None:
    """Close the singleton Neo4j driver on shutdown."""
    global _driver
    if _driver is not None:
        _driver.close()
        _driver = None


def get_driver(settings: Settings) -> Driver | None:
    if _driver is None:
        return init_driver(settings)
    return _driver


def verify_neo4j_connection(settings: Settings) -> tuple[bool, str]:
    """Verify Neo4j connectivity without leaking secrets."""
    driver = get_driver(settings)
    if driver is None:
        return False, "Konfigurasi Neo4j belum lengkap di .env."
    try:
        driver.verify_connectivity()
        return True, "connected"
    except AuthError:
        return False, "Autentikasi Neo4j gagal. Periksa NEO4J_USERNAME dan NEO4J_PASSWORD."
    except ServiceUnavailable:
        return False, "Neo4j Desktop belum berjalan atau Bolt URI/port tidak dapat dijangkau."
    except Neo4jError as exc:
        return False, f"Kesalahan koneksi Neo4j: {exc.code or 'NEO4J_ERROR'}"
    except Exception:
        return False, "Gagal terhubung ke Neo4j Desktop."


def execute_read_query(
    settings: Settings,
    cypher: str,
    parameters: dict[str, Any] | None = None,
    timeout: float = 10.0,
) -> list[dict[str, Any]]:
    """Execute a validated read-only Cypher query using session.execute_read()."""
    driver = get_driver(settings)
    if driver is None:
        raise ServiceUnavailable("Neo4j driver belum terinisialisasi.")

    params = parameters or {}

    def _run_tx(tx: Any) -> list[dict[str, Any]]:
        result = tx.run(cypher, params, timeout=timeout)
        return [record.data() for record in result]

    with driver.session(database=settings.neo4j_database) as session:
        return session.execute_read(_run_tx)
