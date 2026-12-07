from typing import Any
from backend.schemas import GraphEdgePayload, GraphNodePayload, GraphPayload


def _to_json_safe(value: Any) -> Any:
    """Convert Neo4j/Python values into JSON-serializable primitives."""
    if value is None or isinstance(value, (str, int, float, bool)):
        return value
    if isinstance(value, list):
        return [_to_json_safe(v) for v in value]
    if isinstance(value, dict):
        return {str(k): _to_json_safe(v) for k, v in value.items()}
    return str(value)


def sanitize_raw_data(records: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Ensure all Neo4j records are JSON-serializable."""
    return [_to_json_safe(record) for record in records]


def build_graph_payload(records: list[dict[str, Any]]) -> GraphPayload:
    """Build a deduplicated GraphPayload from Neo4j records when node/rel data is present."""
    nodes_map: dict[str, GraphNodePayload] = {}
    edges_map: dict[str, GraphEdgePayload] = {}

    for row in records:
        comp_id = row.get("component_id") or row.get("kode_part")
        comp_name = row.get("komponen") or row.get("nama_komponen")
        if comp_id and comp_name:
            nid = f"Komponen:{comp_id}"
            if nid not in nodes_map:
                props = {
                    k: _to_json_safe(v)
                    for k, v in row.items()
                    if k in ("kode_part", "harga", "pagerank") and v is not None
                }
                nodes_map[nid] = GraphNodePayload(
                    id=nid,
                    label=str(comp_name),
                    type="Komponen",
                    properties=props,
                )

            models = row.get("model_terkait") or row.get("model_terdampak")
            if isinstance(models, list):
                for m_name in models:
                    if not m_name:
                        continue
                    mid = f"Model:{m_name}"
                    if mid not in nodes_map:
                        nodes_map[mid] = GraphNodePayload(
                            id=mid,
                            label=str(m_name),
                            type="Model",
                            properties={},
                        )
                    eid = f"{nid}|KOMPATIBEL_DENGAN|{mid}"
                    if eid not in edges_map:
                        edges_map[eid] = GraphEdgePayload(
                            id=eid,
                            source=nid,
                            target=mid,
                            label="KOMPATIBEL_DENGAN",
                            type="KOMPATIBEL_DENGAN",
                            properties={},
                        )

    return GraphPayload(
        nodes=list(nodes_map.values())[:50],
        edges=list(edges_map.values())[:80],
    )
