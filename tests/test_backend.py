from unittest.mock import patch
from fastapi.testclient import TestClient

from backend.cypher_validator import validate_cypher
from backend.graph_builder import build_graph_payload
from backend.main import app


def test_validator_accepts_valid_read_query():
    res = validate_cypher(
        "MATCH (k:Komponen)-[:KOMPATIBEL_DENGAN]->(m:Model) RETURN k.nama LIMIT 10"
    )
    assert res.is_valid is True
    assert "LIMIT 10" in res.cypher


def test_validator_appends_limit_when_missing():
    res = validate_cypher("MATCH (k:Komponen) RETURN k.nama")
    assert res.is_valid is True
    assert "LIMIT 25" in res.cypher


def test_validator_caps_excessive_limit():
    res = validate_cypher("MATCH (k:Komponen) RETURN k.nama LIMIT 100")
    assert res.is_valid is True
    assert "LIMIT 25" in res.cypher


def test_validator_rejects_write_operations():
    for bad in [
        "CREATE (n:Komponen {nama: 'X'}) RETURN n",
        "MERGE (n:Komponen {id: '1'}) RETURN n",
        "MATCH (n:Komponen) SET n.harga = 0 RETURN n",
        "MATCH (n:Komponen) DELETE n RETURN n",
        "CALL db.labels()",
    ]:
        res = validate_cypher(bad)
        assert res.is_valid is False


def test_validator_rejects_multi_statement():
    res = validate_cypher("MATCH (n:Komponen) RETURN n LIMIT 5; DELETE n")
    assert res.is_valid is False


def test_graph_builder_deduplicates_nodes_and_edges():
    records = [
        {
            "component_id": "K-001",
            "komponen": "Filter Oli",
            "kode_part": "K-001",
            "harga": 50000,
            "model_terkait": ["Avanza", "Xenia"],
        },
        {
            "component_id": "K-001",
            "komponen": "Filter Oli",
            "kode_part": "K-001",
            "harga": 50000,
            "model_terkait": ["Avanza"],
        },
    ]
    graph = build_graph_payload(records)
    assert len(graph.nodes) == 3  # 1 Komponen + 2 Model
    assert len(graph.edges) == 2


def test_health_endpoint_when_neo4j_disconnected():
    client = TestClient(app)
    with patch("backend.main.verify_neo4j_connection", return_value=(False, "Neo4j belum berjalan")):
        resp = client.get("/api/health")
    assert resp.status_code == 200
    data = resp.json()
    assert data["api"] == "ok"
    assert data["neo4j"] == "disconnected"


def test_chat_endpoint_empty_question():
    client = TestClient(app)
    resp = client.post("/api/chat", json={"question": "   "})
    assert resp.status_code == 200
    data = resp.json()
    assert data["success"] is False
    assert data["metadata"]["error_code"] == "EMPTY_QUESTION"
