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
    """Build a deduplicated GraphPayload from Neo4j records across all schema entities."""
    nodes_map: dict[str, GraphNodePayload] = {}
    edges_map: dict[str, GraphEdgePayload] = {}

    def _add_node(nid: str, label: str, ntype: str, props: dict[str, Any] | None = None) -> None:
        if nid not in nodes_map:
            nodes_map[nid] = GraphNodePayload(
                id=nid,
                label=str(label),
                type=ntype,
                properties=props or {},
            )

    def _add_edge(src: str, dst: str, rel_type: str, props: dict[str, Any] | None = None) -> None:
        eid = f"{src}|{rel_type}|{dst}"
        if eid not in edges_map:
            edges_map[eid] = GraphEdgePayload(
                id=eid,
                source=src,
                target=dst,
                label=rel_type,
                type=rel_type,
                properties=props or {},
            )

    for row in records:
        comp_id = row.get("component_id") or row.get("kode_part") or row.get("id")
        comp_name = row.get("komponen") or row.get("nama_komponen") or (row.get("nama") if row.get("kode_part") else None)
        comp_nid: str | None = None
        if comp_name:
            comp_key = comp_id or comp_name
            comp_nid = f"Komponen:{comp_key}"
            props = {
                k: _to_json_safe(v)
                for k, v in row.items()
                if k in ("kode_part", "harga", "pagerank", "stok", "harga_jual") and v is not None
            }
            _add_node(comp_nid, str(comp_name), "Komponen", props)

        # Single-value Model
        model_name = row.get("model") or row.get("nama_model")
        if isinstance(model_name, str) and model_name.strip():
            mid = f"Model:{model_name}"
            _add_node(mid, model_name, "Model")
            if comp_nid:
                _add_edge(comp_nid, mid, "KOMPATIBEL_DENGAN")

        # List of Models
        models = row.get("model_terkait") or row.get("model_terdampak")
        if isinstance(models, list):
            for m_name in models:
                if not m_name:
                    continue
                mid = f"Model:{m_name}"
                _add_node(mid, str(m_name), "Model")
                if comp_nid:
                    _add_edge(comp_nid, mid, "KOMPATIBEL_DENGAN")

        # Pemasok
        pemasok_name = row.get("pemasok") or row.get("nama_pemasok")
        if isinstance(pemasok_name, str) and pemasok_name.strip():
            pid = f"Pemasok:{pemasok_name}"
            _add_node(pid, pemasok_name, "Pemasok", {"kota": row["kota"]} if row.get("kota") else {})
            if comp_nid:
                _add_edge(comp_nid, pid, "DIPASOK_OLEH")

        # Bengkel
        bengkel_name = row.get("bengkel") or row.get("nama_bengkel")
        if isinstance(bengkel_name, str) and bengkel_name.strip():
            bid = f"Bengkel:{bengkel_name}"
            _add_node(bid, bengkel_name, "Bengkel", {"kota": row["kota"]} if row.get("kota") else {})
            if comp_nid:
                _add_edge(bid, comp_nid, "MENYEDIAKAN")

        # Kategori
        kat_name = row.get("kategori") or row.get("nama_kategori")
        if isinstance(kat_name, str) and kat_name.strip():
            kid = f"Kategori:{kat_name}"
            _add_node(kid, kat_name, "Kategori")
            if comp_nid:
                _add_edge(comp_nid, kid, "TERMASUK_DALAM")

        # Merek
        merek_name = row.get("merek") or row.get("nama_merek")
        if isinstance(merek_name, str) and merek_name.strip():
            brid = f"Merek:{merek_name}"
            _add_node(brid, merek_name, "Merek")
            if isinstance(model_name, str) and model_name.strip():
                _add_edge(brid, f"Model:{model_name}", "MEMPRODUKSI")

        # Varian
        varian_name = row.get("varian") or row.get("nama_varian")
        if isinstance(varian_name, str) and varian_name.strip():
            vid = f"Varian:{varian_name}"
            _add_node(vid, varian_name, "Varian")
            if isinstance(model_name, str) and model_name.strip():
                _add_edge(f"Model:{model_name}", vid, "MEMILIKI_VARIAN")
            if comp_nid:
                _add_edge(vid, comp_nid, "MEMAKAI_KOMPONEN")

    return GraphPayload(
        nodes=list(nodes_map.values())[:50],
        edges=list(edges_map.values())[:80],
    )
