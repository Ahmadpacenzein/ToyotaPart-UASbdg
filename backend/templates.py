from dataclasses import dataclass
from typing import Any


@dataclass(frozen=True)
class QueryTemplate:
    intent: str
    cypher: str
    parameters: dict[str, Any]
    hop_label: str
    gds_badges: list[str]


def match_mandatory_template(question: str) -> QueryTemplate | None:
    """Match the 3 mandatory business questions from documentation."""
    q = question.lower()

    # Pertanyaan 2: PageRank criticality
    if "pagerank" in q or ("paling kritis" in q and "komponen" in q):
        return QueryTemplate(
            intent="pagerank_analysis",
            cypher=(
                "MATCH (k:Komponen)-[:KOMPATIBEL_DENGAN]->(m:Model)\n"
                "RETURN k.id AS component_id, k.nama AS komponen, k.kode_part AS kode_part,\n"
                "       k.pagerank AS pagerank, count(DISTINCT m) AS jumlah_model,\n"
                "       collect(DISTINCT m.nama) AS model_terkait\n"
                "ORDER BY k.pagerank DESC, jumlah_model DESC\n"
                "LIMIT 25"
            ),
            parameters={},
            hop_label="GDS PageRank Centrality",
            gds_badges=["GDS PageRank", "Multi-Hop"],
        )

    # Pertanyaan 3: Kedekatan dua model & klaster Louvain
    if ("klaster" in q or "louvain" in q or "seberapa dekat" in q) and (
        "avanza" in q or "innova" in q or "xenia" in q
    ):
        model_a = "Avanza"
        model_b = "Innova" if "innova" in q else "Xenia"
        return QueryTemplate(
            intent="louvain_cluster",
            cypher=(
                "MATCH (a:Model), (b:Model)\n"
                "WHERE toLower(a.nama) CONTAINS toLower($model_a)\n"
                "  AND toLower(b.nama) CONTAINS toLower($model_b)\n"
                "OPTIONAL MATCH (a)-[r:BERBAGI_KOMPONEN]-(b)\n"
                "RETURN a.nama AS model_a, a.komunitas AS komunitas_a,\n"
                "       b.nama AS model_b, b.komunitas AS komunitas_b,\n"
                "       r.jumlah AS jumlah_komponen_bersama,\n"
                "       (a.komunitas IS NOT NULL AND a.komunitas = b.komunitas) AS klaster_sama\n"
                "LIMIT 25"
            ),
            parameters={"model_a": model_a, "model_b": model_b},
            hop_label="GDS Louvain Community",
            gds_badges=["GDS Louvain", "Model Similarity"],
        )

    # Pertanyaan 1: Komponen paling banyak dipakai bersama & model terdampak
    if ("paling banyak" in q and ("dipakai" in q or "digunakan" in q)) or (
        "terdampak" in q and "komponen" in q
    ):
        return QueryTemplate(
            intent="shared_components",
            cypher=(
                "MATCH (p:Perusahaan)-[:MEMILIKI_MEREK]->(:Merek)-[:MEMPRODUKSI]->(m:Model)\n"
                "MATCH (k:Komponen)-[:KOMPATIBEL_DENGAN]->(m)\n"
                "RETURN p.nama AS perusahaan, k.id AS component_id, k.nama AS komponen,\n"
                "       k.kode_part AS kode_part, count(DISTINCT m) AS jumlah_model,\n"
                "       collect(DISTINCT m.nama) AS model_terdampak\n"
                "ORDER BY jumlah_model DESC\n"
                "LIMIT 25"
            ),
            parameters={},
            hop_label="Multi-Hop Aggregation",
            gds_badges=["Multi-Hop", "Impact Analysis"],
        )

    return None
