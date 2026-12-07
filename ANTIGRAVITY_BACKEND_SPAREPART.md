# Instruksi Antigravity — Backend AI Sparepart Graph (Neo4j + Groq)

> **Tujuan:** Implementasikan backend untuk proyek Graf Rantai Komponen & Kompatibilitas Sparepart. Frontend HTML/CSS/JS sudah ada di workspace proyek pengguna. Backend harus diintegrasikan dengan UI yang sudah tersedia, bukan mengganti atau mendesain ulang UI.
>
> **PENTING — API KEY:** Jangan menyalin API key yang pernah dikirim di chat ke source code, dokumentasi, log, screenshot, atau file `.md`. API key tersebut sudah terekspos di percakapan; pemilik sebaiknya segera revoke/rotate dari Groq Console lalu masukkan key baru hanya ke `.env` lokal. Jangan pernah meminta atau menampilkan key di UI.

---

## 1. Instruksi utama untuk Antigravity

Bertindak sebagai senior Python backend engineer. Kerjakan langsung pada workspace/repository yang sedang terbuka.

Sebelum mengubah file:

1. Periksa seluruh struktur proyek dan identifikasi file HTML, CSS, JavaScript, asset, serta library visualisasi graph yang sudah digunakan.
2. Baca HTML dan JavaScript untuk menemukan:
   - elemen input chat dan tombol kirim;
   - area pesan/chat;
   - area jawaban AI;
   - area kode Cypher;
   - area tabel/data mentah;
   - area visualisasi graph;
   - elemen status koneksi/loading/error;
   - ID, class, event handler, dan format data yang sudah diharapkan UI.
3. Jangan mengarang ID elemen atau response format. Cocokkan backend dengan kontrak yang benar-benar ditemukan pada frontend.
4. Pertahankan desain, warna, layout, animasi, responsivitas, dan seluruh interaksi UI yang sudah ada. Jangan membuat frontend baru kecuali ada bagian yang benar-benar belum tersedia; jika perlu, tambahkan secara minimal.
5. Periksa file CSV yang sudah ada dan skema Neo4j aktual. Jangan mengasumsikan data contoh dari dokumentasi pasti sama dengan isi database.
6. Buat rencana singkat berdasarkan temuan workspace, kemudian implementasikan sampai aplikasi bisa dijalankan lokal.
7. Jangan menghapus, mengganti nama, atau menimpa file data dan frontend yang sudah ada tanpa alasan teknis yang jelas.

**Jika HTML tidak ditemukan di workspace:** jangan membuat UI pengganti secara diam-diam. Buat backend dan dokumentasikan dengan jelas endpoint/kontrak yang diperlukan, lalu laporkan bahwa integrasi visual final menunggu file frontend.

---

## 2. Konteks proyek dan sumber kebenaran

Proyek menggunakan Neo4j sebagai graph database, Groq API sebagai LLM, dan antarmuka chat berbahasa Indonesia.

Tujuan aplikasi:
- Pengguna awam bertanya menggunakan bahasa sehari-hari.
- LLM memahami maksud pertanyaan dan menyusun Cypher.
- Backend memvalidasi Cypher sebelum query dijalankan.
- Neo4j mengembalikan data.
- Backend membentuk visualisasi graph dari hasil query.
- LLM merangkum hasil hanya berdasarkan data Neo4j.
- UI menampilkan jawaban, Cypher, data mentah, dan graph.

Contoh use case utama:
- “Filter oli Avanza habis, apakah bisa pakai punya Daihatsu Xenia?”
- “Kampas rem apa yang cocok untuk Toyota Avanza?”
- “Kalau filter udara Avanza tidak tersedia, mobil apa yang memakai komponen yang sama?”
- “Apa saja komponen yang sama antara Avanza dan Xenia?”
- “Bengkel mana yang menyediakan filter oli?”
- “Berapa harga komponen tersebut di setiap bengkel?”
- “Siapa pemasok komponen ini?”
- “Jika pemasok tertentu berhenti, model kendaraan apa yang terdampak?”
- “Komponen apa yang paling banyak dipakai berbagai model?”
- “Komponen mana yang memiliki PageRank tertinggi?”
- “Seberapa dekat Avanza dan Innova berdasarkan komponen bersama?”

**Batas kebenaran:** data proyek adalah data sintetis/ilustratif. Relasi kompatibilitas tidak boleh dipresentasikan sebagai jaminan kecocokan kendaraan nyata. Jawaban harus memakai frasa seperti “menurut data pada database”. Jangan mengarang spesifikasi OEM, tahun kendaraan, nomor part, ukuran, atau rekomendasi keselamatan yang tidak tersedia di graph.

---

## 3. Skema graph yang menjadi acuan awal

Dokumentasi proyek mendefinisikan 8 label node:

| Label | Properti yang diketahui |
|---|---|
| `Perusahaan` | `id`, `nama`, `negara` |
| `Merek` | `id`, `nama` |
| `Model` | `id`, `nama`, `segmen`, `platform_asli`, `pagerank`, `komunitas` |
| `Varian` | `id`, `nama`, `transmisi`, `kapasitas_cc` |
| `Komponen` | `id`, `kode_part`, `nama`, `harga`, `pagerank` |
| `Kategori` | `id`, `nama` |
| `Pemasok` | `id`, `nama`, `kota` |
| `Bengkel` | `id`, `nama`, `kota` |

Relasi dan arah:

| Relasi | Arah |
|---|---|
| `MEMILIKI_MEREK` | `Perusahaan -> Merek` |
| `MEMPRODUKSI` | `Merek -> Model` |
| `MEMILIKI_VARIAN` | `Model -> Varian` |
| `MEMAKAI_KOMPONEN` | `Varian -> Komponen`, properti `jumlah` |
| `KOMPATIBEL_DENGAN` | `Komponen -> Model` |
| `DIPASOK_OLEH` | `Komponen -> Pemasok` |
| `TERMASUK_DALAM` | `Komponen -> Kategori` |
| `MENYEDIAKAN` | `Bengkel -> Komponen`, properti `stok`, `harga_jual` |
| `BERBAGI_KOMPONEN` | `Model -> Model`, properti `jumlah`; relasi turunan untuk Louvain |

Gunakan skema ini sebagai prompt awal, tetapi **verifikasi database aktual** menggunakan `SHOW LABELS`, `SHOW RELATIONSHIP TYPES`, `SHOW INDEXES`, dan query inspeksi properti yang aman. Jangan membuat asumsi bahwa setiap properti ada sebelum diverifikasi.

### Aturan penting kompatibilitas

Relasi `(:Komponen)-[:KOMPATIBEL_DENGAN]->(:Model)` adalah sumber utama pencarian kompatibilitas di proyek.

Untuk pertanyaan “Apakah filter oli Avanza bisa memakai komponen Xenia?” cari komponen yang memiliki relasi kompatibilitas ke kedua model. Jangan menyimpulkan kompatibilitas hanya dari nama, merek, atau kesamaan platform.

Contoh pola Cypher konseptual:

```cypher
MATCH (k:Komponen)-[:KOMPATIBEL_DENGAN]->(a:Model),
      (k)-[:KOMPATIBEL_DENGAN]->(b:Model)
WHERE toLower(a.nama) CONTAINS toLower($model_a)
  AND toLower(b.nama) CONTAINS toLower($model_b)
RETURN DISTINCT k.id AS component_id,
       k.nama AS komponen,
       k.kode_part AS kode_part,
       k.harga AS harga
LIMIT 25
```

Jangan langsung memakai contoh ini jika hasil inspeksi skema menunjukkan perbedaan. Gunakan parameter, bukan interpolasi string.

**Batasan skema:** kompatibilitas saat ini berada di level `Model`, bukan tahun produksi atau `Varian`. Jika pengguna bertanya tentang tahun/varian tertentu, jelaskan bahwa data saat ini hanya dapat memeriksa level model kecuali ada atribut/relasi tambahan yang benar-benar ditemukan.

---

## 4. Teknologi dan arsitektur yang diminta

Gunakan:
- Python 3.11+ (sesuaikan versi Python workspace bila sudah ditentukan).
- FastAPI untuk REST API backend, kecuali repository sudah memiliki framework backend yang berjalan dan lebih tepat untuk dipertahankan.
- Neo4j official Python driver.
- Groq Python SDK.
- `python-dotenv` untuk konfigurasi lokal.
- Pydantic untuk request/response schema.
- Uvicorn sebagai server lokal.
- Library visualisasi graph yang sudah digunakan HTML. Jika belum ada, pilih satu yang ringan dan integrasikan secara minimal (misalnya Cytoscape.js atau vis-network); jangan memasang library kedua jika UI sudah memakai library graph.

Arsitektur:

```text
Existing HTML/CSS/JS
       |
       | HTTP fetch / JSON
       v
FastAPI Backend
       |
       +--> Groq Qwen 27B: interpretasi pertanyaan -> JSON berisi Cypher + parameter
       |
       +--> Cypher validator + read-only transaction
       |
       +--> Neo4j Desktop local Bolt connection
       |
       +--> Graph payload builder (nodes + edges)
       |
       +--> Groq Qwen 27B: rangkum hasil database
       |
       v
JSON response:
answer + cypher + raw_data + graph + metadata
       |
       v
Existing UI renders answer, query, table, graph
```

Jangan mengirim kredensial Neo4j atau Groq ke browser. Semua akses dilakukan dari backend.

---

## 5. Model Groq

Gunakan model ID yang terverifikasi pada dokumentasi Groq saat implementasi. Target model yang diminta adalah Qwen 27B.

Default saat dokumen ini dibuat:
```env
GROQ_MODEL=qwen/qwen3.8-27b
```

Catatan:
- Jangan memakai ID model berdasarkan tebakan.
- Cek model aktif pada dokumentasi Groq atau endpoint daftar model sebelum finalisasi.
- Model dapat berubah/deprecated; karena itu model wajib diatur melalui `.env`.
- Gunakan `temperature=0` untuk tahap pembentukan Cypher agar lebih konsisten.
- Jika model mendukung JSON mode/structured output, gunakan agar keluaran generator query dapat diparse dengan aman.
- Jika parameter khusus reasoning tidak kompatibel dengan model/API yang dipakai, jangan kirim parameter itu.

Referensi resmi:
- Model Groq: https://console.groq.com/docs/models
- Groq API reference: https://console.groq.com/docs/api-reference
- Tool use: https://console.groq.com/docs/tool-use/overview

Pola inisialisasi:

```python
import os
from groq import Groq

groq_client = Groq(api_key=os.environ["GROQ_API_KEY"])
GROQ_MODEL = os.getenv("GROQ_MODEL", "qwen/qwen3.8-27b")
```

Gunakan environment variable. Jangan hardcode API key.

---

## 6. Konfigurasi Neo4j Desktop lokal

Aplikasi harus dapat terhubung ke database lokal yang dijalankan melalui Neo4j Desktop.

Buat `.env.example`:

```env
# Groq
GROQ_API_KEY=isi_api_key_baru_di_lokal
GROQ_MODEL=qwen/qwen3.8-27b

# Neo4j Desktop local DBMS
NEO4J_URI=bolt://localhost:7687
NEO4J_USERNAME=neo4j
NEO4J_PASSWORD=isi_password_neo4j
NEO4J_DATABASE=neo4j

# Backend
HOST=127.0.0.1
PORT=8000
APP_ENV=development
```

Instruksi:
1. Pengguna menjalankan DBMS dari Neo4j Desktop.
2. Pastikan DBMS berstatus Running.
3. Buka Connection details dan salin Bolt URI, username, serta password.
4. Masukkan nilai ke `.env` lokal.
5. Jika port bukan `7687`, ubah `NEO4J_URI` sesuai port aktual.
6. Jangan menganggap password default selalu `neo4j`.
7. Jangan memakai AuraDB atau Docker sebagai keharusan. Target utama adalah Neo4j Desktop lokal.
8. Buat fungsi `verify_neo4j_connection()` yang memanggil `driver.verify_connectivity()` dan endpoint health yang mengembalikan status tanpa membocorkan password.
9. Gunakan satu Neo4j driver singleton selama aplikasi berjalan, lalu tutup saat shutdown.
10. Jangan mengubah konfigurasi DBMS atau data Neo4j pengguna.

Contoh driver:

```python
from neo4j import GraphDatabase
import os

driver = GraphDatabase.driver(
    os.environ["NEO4J_URI"],
    auth=(
        os.environ["NEO4J_USERNAME"],
        os.environ["NEO4J_PASSWORD"],
    ),
)
```

Gunakan database dari `NEO4J_DATABASE` pada setiap session.

---

## 7. Backend API yang perlu dibuat

Sesuaikan path endpoint dengan kebutuhan frontend yang ditemukan. Jika tidak ada kontrak yang sudah ada, implementasikan default berikut:

### `GET /api/health`

Response:
```json
{
  "api": "ok",
  "neo4j": "connected",
  "groq": "configured",
  "model": "qwen/qwen3.8-27b"
}
```

Jangan menampilkan API key/password. Jika koneksi gagal, kembalikan status yang jelas tanpa secret.

### `POST /api/chat`

Request:
```json
{
  "message": "Filter oli Avanza habis, apakah bisa pakai punya Xenia?",
  "mode": "free",
  "history": []
}
```

`mode`:
- `free`: Text-to-Cypher bebas, tetapi selalu divalidasi.
- `template`: gunakan template query teruji untuk tiga pertanyaan bisnis wajib.
- Jika frontend tidak punya pemilih mode, gunakan `free` sebagai default dan jangan menambah kontrol UI tanpa kebutuhan.

Response standar:
```json
{
  "success": true,
  "answer": "Berdasarkan data pada database ...",
  "cypher": "MATCH ...",
  "parameters": {
    "model_a": "Avanza",
    "model_b": "Xenia"
  },
  "raw_data": [],
  "graph": {
    "nodes": [],
    "edges": []
  },
  "metadata": {
    "mode": "free",
    "model": "qwen/qwen3.8-27b",
    "row_count": 0,
    "execution_ms": 0,
    "query_valid": true,
    "data_found": false
  },
  "follow_up": null
}
```

Response error tetap konsisten:
```json
{
  "success": false,
  "answer": "Maaf, database belum dapat dihubungi. Periksa status Neo4j Desktop.",
  "cypher": null,
  "parameters": {},
  "raw_data": [],
  "graph": {"nodes": [], "edges": []},
  "metadata": {"error_code": "NEO4J_CONNECTION_ERROR"}
}
```

### Endpoint tambahan (jika diperlukan oleh UI)

- `GET /api/graph/overview`: ringkasan jumlah node/relasi dan graph overview.
- `GET /api/suggestions`: daftar contoh pertanyaan.
- `GET /api/health/neo4j`: status Neo4j terpisah.

Jangan membuat endpoint yang tidak digunakan hanya untuk memperbanyak fitur.

---

## 8. Pipeline LLM yang wajib

Pisahkan tugas menjadi dua tahap LLM.

### Tahap A — Text-to-Cypher

Input ke LLM:
- pertanyaan asli pengguna;
- skema node, properti, dan relasi yang sudah diverifikasi;
- instruksi keamanan;
- beberapa contoh pertanyaan dan pola query yang benar.

Minta LLM menghasilkan JSON terstruktur, bukan teks bebas. Format internal yang disarankan:

```json
{
  "intent": "cross_brand_compatibility",
  "cypher": "MATCH ... RETURN ... LIMIT 25",
  "parameters": {
    "model_a": "Avanza",
    "model_b": "Xenia"
  },
  "clarification": null,
  "explanation": "Mencari komponen yang kompatibel dengan kedua model."
}
```

Nilai `intent` boleh berupa kategori seperti:
- `component_search`
- `cross_brand_compatibility`
- `model_components`
- `supplier_lookup`
- `supplier_impact`
- `workshop_stock`
- `workshop_price`
- `component_price`
- `shared_components`
- `pagerank_analysis`
- `model_similarity`
- `louvain_cluster`
- `general_graph_query`
- `needs_clarification`
- `out_of_scope`

LLM hanya boleh mengeluarkan satu query baca. Jangan mengizinkan query tulis.

### Prompt sistem Text-to-Cypher

Gunakan prompt yang setara dengan aturan berikut:

```text
Kamu adalah penerjemah pertanyaan bahasa Indonesia menjadi Cypher Neo4j.
Tugasmu hanya membuat query READ-ONLY berdasarkan skema yang diberikan.

ATURAN:
1. Gunakan hanya label, properti, dan relasi yang ada dalam skema terverifikasi.
2. Jangan mengarang nama node, properti, relasi, nilai, atau fakta.
3. Semua nilai dari pengguna wajib dimasukkan sebagai parameter Cypher ($nama_parameter).
4. Jangan pernah menggabungkan input pengguna langsung ke string query.
5. Hanya satu statement Cypher.
6. Hanya operasi baca: MATCH, OPTIONAL MATCH, WHERE, WITH, UNWIND,
   RETURN, ORDER BY, SKIP, LIMIT, DISTINCT, UNION jika benar-benar perlu.
7. Dilarang CREATE, MERGE, SET, DELETE, DETACH DELETE, REMOVE,
   DROP, ALTER, LOAD CSV, FOREACH, CALL, USE, SHOW, TERMINATE,
   GRANT, DENY, REVOKE, dan prosedur/fungsi yang mengubah data.
8. Query harus memiliki LIMIT maksimal 25.
9. Jangan gunakan APOC atau GDS procedure lewat CALL.
10. Jika pertanyaan ambigu, butuh tahun/varian yang tidak tersedia,
    atau nama model tidak jelas, minta klarifikasi. Jangan menebak.
11. Untuk kompatibilitas lintas model, cari node Komponen yang
    memiliki KOMPATIBEL_DENGAN ke kedua Model.
12. Jangan menyatakan dua komponen kompatibel hanya karena nama,
    kategori, merek, atau platformnya mirip.
13. Jika pertanyaan di luar cakupan skema, tandai out_of_scope.
14. Keluarkan JSON sesuai schema yang diminta, tanpa markdown.

Skema graf:
[INJECT SKEMA YANG SUDAH DIVERIFIKASI]
```

**Catatan:** validasi backend tetap wajib. Prompt bukan security boundary.

### Tahap B — Answer Generation

Kirim ke LLM:
- pertanyaan asli;
- hasil query Neo4j (raw data);
- bila relevan, nama intent.

Aturan system prompt:
- Jawab dalam bahasa Indonesia yang sederhana dan ramah.
- Jawab hanya berdasarkan hasil query.
- Jangan menambah fakta otomotif dari pengetahuan umum.
- Jika hasil kosong, katakan data tidak ditemukan di database.
- Jangan mengklaim kompatibilitas aktual/aman untuk kendaraan nyata.
- Untuk kompatibilitas, tulis “menurut data kompatibilitas pada database”.
- Jika hasil hanya level Model, jangan mengklaim berlaku untuk semua tahun/varian.
- Sebutkan nama komponen, model, pemasok, bengkel, stok, atau harga hanya jika ada di raw data.
- Jangan menampilkan reasoning internal.
- Jangan mengubah atau membuat ulang query pada tahap jawaban.

Jika LLM gagal merangkum, gunakan fallback deterministik dari raw data. Jangan mengarang jawaban.

---

## 9. Validasi dan keamanan Cypher (WAJIB)

Keamanan lebih penting daripada fleksibilitas.

Implementasikan:
1. Satu statement saja.
2. Hanya query baca.
3. Tolak keyword/prosedur write/admin termasuk `CREATE`, `MERGE`, `SET`, `DELETE`, `DETACH DELETE`, `REMOVE`, `DROP`, `ALTER`, `LOAD CSV`, `FOREACH`, `CALL`, `USE`, `GRANT`, `DENY`, `REVOKE`, `TERMINATE`.
4. Jangan hanya mengandalkan regex sederhana tanpa memperhatikan komentar/string. Buat validator konservatif; jika query tidak bisa dipastikan aman, tolak.
5. Batasi `LIMIT` maksimal 25. Jika tidak ada, tambahkan `LIMIT 25` dengan cara yang aman; jika sudah lebih besar, tolak atau turunkan secara terkontrol.
6. Query harus memakai parameter Neo4j.
7. Jalankan hanya dengan `session.execute_read()` / read transaction.
8. Tambahkan timeout transaksi dan batas jumlah baris.
9. Jangan mengeksekusi query hasil LLM sebelum lolos validator.
10. Jangan mengembalikan stack trace, password, atau API key ke browser.
11. Jangan menerima Cypher mentah dari browser sebagai input endpoint chat.
12. Batasi ukuran pesan dan history.
13. Terapkan CORS hanya untuk origin frontend lokal yang benar-benar dipakai.
14. Tambahkan rate limit sederhana jika sesuai arsitektur, setidaknya batas request per sesi.
15. Jangan log secret atau seluruh environment.

Jika query error:
- kirim pesan error yang sudah disanitasi ke LLM untuk satu kali perbaikan;
- validasi ulang query hasil perbaikan;
- eksekusi ulang satu kali saja;
- jika masih gagal, tampilkan error yang ramah dan jangan melakukan retry tanpa batas.

**Jangan gunakan `execute_write()` untuk fitur chat.** Aplikasi ini hanya membaca database.

---

## 10. Fleksibilitas pertanyaan orang awam

Aplikasi harus menerima kalimat bebas, sinonim, dan variasi susunan kata, bukan hanya tiga pertanyaan tetap.

Contoh kelompok pertanyaan yang perlu ditangani:

### A. Kompatibilitas lintas merek
- “Filter oli Avanza habis, bisa pakai punya Xenia?”
- “Kampas rem Xenia cocok tidak untuk Avanza?”
- “Mobil Daihatsu apa yang menggunakan komponen yang sama dengan Avanza?”
- “Ada alternatif filter udara untuk Avanza dari merek lain?”
- “Apakah komponen ini bisa dipakai di dua mobil tersebut?”

### B. Komponen per kendaraan
- “Sparepart apa saja yang digunakan Avanza?”
- “Apa saja komponen untuk Toyota Innova?”
- “Tampilkan komponen kategori rem untuk Xenia.”
- “Berapa harga komponen yang dipakai Avanza?”

### C. Pemasok
- “Siapa pemasok filter oli?”
- “Pemasok mana yang menyediakan komponen paling banyak?”
- “Kalau pemasok ini berhenti, mobil apa yang terdampak?”
- “Komponen apa saja yang dipasok perusahaan tersebut?”

### D. Bengkel dan stok
- “Bengkel mana yang punya filter oli?”
- “Di bengkel mana kampas rem tersedia?”
- “Berapa stok filter oli di setiap bengkel?”
- “Bengkel mana yang menjual komponen ini paling murah?”

### E. Analisis graph
- “Komponen apa yang digunakan paling banyak mobil?”
- “Komponen apa yang paling sentral?”
- “Mobil apa yang paling mirip dari komponen yang digunakan?”
- “Apakah Avanza dan Innova berada dalam klaster yang sama?”
- “Seberapa dekat hubungan Avanza dengan Xenia?”

### Perilaku klarifikasi

Jika pengguna hanya menulis:
- “Apakah cocok?”
- “Cari alternatifnya.”
- “Bagaimana dengan yang Daihatsu?”

dan konteks percakapan sebelumnya tidak cukup, minta detail yang hilang. Jika konteks percakapan sebelumnya cukup, gunakan konteks itu.

Simpan history percakapan secara terbatas di sisi frontend/request untuk membantu referensi seperti “yang itu”, tetapi jangan membiarkan history mengubah skema atau melewati validator.

Jika pengguna menyebut komponen dan model yang tidak ditemukan:
- jangan membuat nama alternatif;
- cari kecocokan nama secara aman (misalnya normalisasi huruf besar/kecil);
- bila ada beberapa kandidat, minta pengguna memilih;
- bila tidak ada, beri tahu bahwa entitas tidak ditemukan.

---

## 11. Graph visualization payload

Backend harus mengembalikan node dan edge yang bisa dipakai library graph pada HTML.

Format internal netral:

```json
{
  "nodes": [
    {
      "id": "component:K-001",
      "label": "Filter Oli",
      "type": "Komponen",
      "properties": {
        "kode_part": "K-001",
        "harga": 50000
      }
    },
    {
      "id": "model:M-001",
      "label": "Avanza",
      "type": "Model",
      "properties": {}
    }
  ],
  "edges": [
    {
      "id": "component:K-001|KOMPATIBEL_DENGAN|model:M-001",
      "source": "component:K-001",
      "target": "model:M-001",
      "label": "KOMPATIBEL_DENGAN",
      "type": "KOMPATIBEL_DENGAN",
      "properties": {}
    }
  ]
}
```

Ketentuan:
- ID node harus unik, gunakan kombinasi label + `id` node database.
- Jangan memakai `elementId()` sebagai ID permanen lintas sesi jika node punya properti `id`.
- Edge harus memiliki source/target yang benar.
- Pertahankan arah relasi.
- Hindari node/edge duplikat.
- Batasi graph payload agar tidak terlalu besar.
- Jika hasil query bukan path/graph, bangun graph dari entitas dan relasi yang memang tersedia atau kembalikan graph kosong dengan alasan; jangan menciptakan edge.
- Jika query mengembalikan path, gunakan `nodes(path)` dan `relationships(path)` untuk membangun graph.
- Jika query mengembalikan tabel, backend boleh menjalankan query visualisasi pendamping yang read-only berdasarkan entitas hasil, atau membangun graph dari data node/relasi yang dikembalikan. Jangan melakukan query kedua yang tidak terkait.
- UI harus menampilkan graph hanya jika ada node/edge.
- Klik node (jika UI sudah mendukung) dapat menampilkan detail properti.
- Gunakan warna/ikon sesuai mapping tipe node yang sudah ada di frontend; jangan mengubah desain tanpa perlu.

**Penting:** jangan meminta LLM menggambar graph atau mengarang struktur graph. Graph berasal dari data Neo4j, bukan teks jawaban LLM.

---

## 12. Menampilkan Cypher dan raw data

Setiap respons sukses harus menyertakan:
- `cypher`: query yang benar-benar dieksekusi (setelah validasi/perbaikan);
- `parameters`: parameter query, tanpa secret;
- `raw_data`: baris hasil Neo4j dalam format JSON-serializable;
- `graph`: node/edge hasil pemetaan database;
- `answer`: narasi ringkas dari LLM;
- `metadata`: mode, model, durasi, jumlah baris, status query.

Cypher harus ditampilkan di UI dalam code block/area yang sudah disediakan. Raw data ditampilkan dalam tabel atau panel detail yang sudah ada. Jangan hanya menampilkan jawaban natural language.

---

## 13. Tiga pertanyaan bisnis wajib dari dokumentasi

Pastikan backend dapat menangani pertanyaan bisnis berikut, dengan template yang bisa dipakai pada mode `template` dan contoh untuk mode `free`.

### Pertanyaan 1 — Komponen paling banyak dipakai bersama dan model terdampak

“Komponen apa yang dipakai bersama oleh paling banyak model dalam satu grup perusahaan, dan model apa saja yang terdampak jika komponen itu bermasalah?”

Teknik: multi-hop dan agregasi.

### Pertanyaan 2 — Komponen paling kritis menurut PageRank

“Komponen mana yang paling kritis menurut PageRank, dan apakah itu sama dengan komponen dengan jumlah model terbanyak?”

Teknik: GDS Centrality.

Pastikan properti `pagerank` benar-benar sudah ada. Jika belum, beri status bahwa analisis GDS belum dijalankan; jangan mengarang skor.

### Pertanyaan 3 — Kedekatan dua model dan klaster

“Seberapa dekat Model A dan Model B dari sisi komponen bersama, dan apakah keduanya masuk klaster platform yang sama?”

Teknik: Shortest Path dan GDS Community Detection.

Pastikan properti `komunitas` tersedia. Jika belum ada, jelaskan bahwa Louvain belum dijalankan.

Dokumentasi juga menyebut evaluasi:
- validitas Cypher;
- ketepatan hasil dibanding query acuan;
- kesetiaan jawaban terhadap data;
- kualitas Louvain (purity/NMI bila dievaluasi);
- konsistensi 3–5 kali pengujian;
- perbandingan mode Template dan Text-to-Cypher.

Jangan mengubah ketiga pertanyaan wajib ini menjadi sekadar contoh opsional.

---

## 14. Struktur file backend yang disarankan

Sesuaikan dengan repository yang ada. Jika belum ada backend, gunakan struktur:

```text
project/
├── [frontend HTML/CSS/JS yang sudah ada - pertahankan]
├── backend/
│   ├── main.py
│   ├── config.py
│   ├── database.py
│   ├── groq_service.py
│   ├── cypher_generator.py
│   ├── cypher_validator.py
│   ├── answer_service.py
│   ├── graph_builder.py
│   ├── schemas.py
│   ├── prompts.py
│   └── templates.py
├── .env                  # lokal, jangan commit
├── .env.example
├── .gitignore
├── requirements.txt
└── README_BACKEND.md
```

Tanggung jawab:
- `main.py`: FastAPI app, routes, startup/shutdown.
- `config.py`: environment config.
- `database.py`: Neo4j driver, health, read-only query.
- `groq_service.py`: Groq client wrapper.
- `cypher_generator.py`: interpretasi pertanyaan -> JSON query plan.
- `cypher_validator.py`: validasi read-only.
- `answer_service.py`: ringkasan hasil.
- `graph_builder.py`: konversi hasil Neo4j menjadi nodes/edges.
- `schemas.py`: Pydantic models.
- `prompts.py`: prompt Text-to-Cypher dan Answer Generation.
- `templates.py`: template tiga pertanyaan wajib.

Jangan memindahkan file frontend ke folder baru jika itu memutus path asset. Jika FastAPI perlu menyajikan HTML, konfigurasi static mount sesuai struktur aktual; jika frontend sudah memakai server sendiri, gunakan CORS terbatas dan API base URL.

---

## 15. Integrasi frontend yang sudah ada

Setelah membaca HTML/JS, buat adapter API sesuai kebutuhan UI.

Ketentuan:
1. Pertahankan nama ID/class dan struktur DOM yang ada.
2. Hubungkan event submit chat ke `POST /api/chat`.
3. Tampilkan loading state saat menunggu.
4. Tampilkan jawaban AI pada area yang sudah tersedia.
5. Tampilkan Cypher yang dieksekusi.
6. Tampilkan raw data.
7. Kirim payload graph ke library visualisasi yang sudah digunakan.
8. Tampilkan error koneksi/LLM dengan bahasa yang mudah dimengerti.
9. Hindari double submit dan cegah HTML injection dari output LLM (render sebagai text/markdown yang disanitasi).
10. Jangan menyimpan API key pada JavaScript.
11. Jangan menghapus fitur UI yang tidak terkait.

Jika UI sudah memiliki struktur respons tertentu, ikuti struktur UI tersebut dan mapping response backend ke dalamnya. Jangan memaksa frontend mengikuti contoh JSON di dokumen ini jika berbeda; buat adapter di frontend atau backend.

---

## 16. Error handling

Tangani setidaknya:
- Neo4j belum berjalan.
- Bolt URI/port salah.
- Username/password Neo4j salah.
- Database tidak ditemukan.
- Groq API key tidak valid.
- Model Groq tidak tersedia/akses ditolak.
- Rate limit Groq.
- Timeout Groq.
- JSON keluaran LLM tidak valid.
- Query Cypher tidak lolos validator.
- Cypher syntax error.
- Model/kategori/komponen tidak ditemukan.
- Hasil query kosong.
- Graph tidak memiliki edge.
- Data GDS `pagerank`/`komunitas` belum tersedia.

Pesan untuk pengguna harus singkat, jelas, dan tidak menampilkan credential, stack trace, atau detail internal sensitif. Detail teknis boleh masuk log server yang aman tanpa secret.

---

## 17. File requirements dan Git ignore

Buat `requirements.txt` sesuai import aktual, minimal:

```text
fastapi
uvicorn[standard]
neo4j
groq
python-dotenv
pydantic
```

Tambahkan library lain hanya jika benar-benar digunakan, misalnya `httpx` atau `orjson`.

Pastikan `.gitignore` memuat:

```gitignore
.env
.env.*
!.env.example
__pycache__/
*.py[cod]
.venv/
venv/
.pytest_cache/
.coverage
```

Jangan pernah memasukkan `.env` ke Git.

---

## 18. Panduan menjalankan lokal

Buat `README_BACKEND.md` berbahasa Indonesia yang berisi:

1. Prasyarat Python dan Neo4j Desktop.
2. Cara membuka/menjalankan DBMS di Neo4j Desktop.
3. Cara menemukan Bolt URI, username, password, dan nama database.
4. Cara membuat virtual environment.
5. Cara install dependencies.
6. Cara membuat `.env` dari `.env.example`.
7. Cara mengisi Groq API key baru secara lokal.
8. Cara mengisi `GROQ_MODEL=qwen/qwen3.8-27b`.
9. Cara menjalankan backend:
   ```bash
   uvicorn backend.main:app --reload --host 127.0.0.1 --port 8000
   ```
   Sesuaikan command dengan lokasi package aktual.
10. Cara menguji `/api/health`.
11. Cara membuka frontend dan menghubungkannya ke backend.
12. Cara mengatasi port/credential/connection errors.
13. Penjelasan bahwa aplikasi lokal tidak perlu Docker jika Neo4j Desktop sudah berjalan.
14. Peringatan bahwa `.env` berisi secret dan tidak boleh dibagikan.

Tambahkan juga `.env.example`, bukan `.env` berisi key sungguhan.

---

## 19. Testing wajib sebelum menyatakan selesai

Buat pengujian minimal untuk:

### A. Koneksi
- Neo4j Desktop aktif -> health connected.
- Neo4j mati -> pesan error ramah.
- Groq key invalid -> pesan error ramah.

### B. Cypher validator
- Query `MATCH ... RETURN ... LIMIT 25` diterima.
- Query `CREATE`, `MERGE`, `SET`, `DELETE`, `CALL` ditolak.
- Multi-statement ditolak.
- Query tanpa LIMIT diberi LIMIT secara aman atau ditolak.
- LIMIT lebih dari 25 tidak boleh lolos.
- Input pengguna tidak bisa mengubah struktur query lewat Cypher injection.

### C. Pertanyaan natural language
Uji setidaknya:
1. “Filter oli Avanza habis, apakah bisa pakai punya Xenia?”
2. “Kampas rem apa yang cocok untuk Toyota Avanza?”
3. “Sparepart apa saja yang digunakan Avanza?”
4. “Siapa pemasok filter oli?”
5. “Bengkel mana yang menyediakan filter oli?”
6. “Bengkel mana yang menjual komponen paling murah?”
7. “Jika pemasok X berhenti, model apa yang terdampak?”
8. “Komponen mana yang PageRank-nya tertinggi?”
9. “Seberapa dekat Avanza dan Innova?”
10. “Apakah Avanza dan Xenia berada dalam klaster yang sama?”
11. “Apa saja komponen kategori rem?”
12. Pertanyaan di luar skema -> jawaban penolakan/penjelasan yang tepat.

Jangan mengharuskan jawaban contoh selalu menyebut komponen tertentu. Data aktual Neo4j adalah penentu.

### D. UI
- Submit pertanyaan dari HTML.
- Loading dan error state.
- Jawaban tampil.
- Cypher tampil.
- Raw data tampil.
- Graph tampil bila hasil mendukung.
- Percakapan lanjutan seperti “kalau yang Xenia?” menggunakan konteks secara benar.
- Tidak ada secret pada browser/network response.

---

## 20. Kriteria selesai (Definition of Done)

Pekerjaan baru dianggap selesai jika:

- [ ] Backend berjalan lokal.
- [ ] Backend terhubung ke Neo4j Desktop melalui Bolt URI dari `.env`.
- [ ] Backend terhubung ke Groq dengan Qwen 27B aktif.
- [ ] Pertanyaan bahasa Indonesia bebas dapat diproses.
- [ ] Mode template untuk tiga pertanyaan wajib tersedia.
- [ ] Mode Text-to-Cypher tersedia.
- [ ] Cypher read-only divalidasi sebelum eksekusi.
- [ ] Query menggunakan parameter.
- [ ] Error query hanya diperbaiki maksimal satu kali.
- [ ] Jawaban hanya berdasarkan raw data Neo4j.
- [ ] Cypher yang benar-benar dijalankan dapat dilihat.
- [ ] Raw data dapat dilihat.
- [ ] Graph nodes/edges dapat dikirim ke visualisasi HTML.
- [ ] UI existing tetap utuh dan berfungsi.
- [ ] `.env.example`, `.gitignore`, `requirements.txt`, dan `README_BACKEND.md` tersedia.
- [ ] Tidak ada API key/password hardcoded.
- [ ] Pengujian koneksi, validator, chat, dan graph berhasil.

Pada akhir pekerjaan, berikan ringkasan:
1. File yang dibuat/diubah.
2. Endpoint yang tersedia.
3. Cara menjalankan backend dan frontend.
4. Hasil tes yang benar-benar dijalankan.
5. Hal yang belum selesai atau membutuhkan tindakan pengguna.

Jangan mengklaim tes berhasil jika belum benar-benar menjalankannya.

---

## 21. Prioritas implementasi

Kerjakan berurutan agar mudah ditelusuri:

1. Audit workspace dan frontend.
2. Audit CSV dan skema Neo4j aktual.
3. Buat konfigurasi `.env.example`.
4. Implementasikan Neo4j connection + health.
5. Implementasikan Groq connection + test model.
6. Implementasikan Text-to-Cypher JSON generation.
7. Implementasikan validator read-only.
8. Implementasikan eksekusi query dan retry satu kali.
9. Implementasikan answer generation.
10. Implementasikan graph builder.
11. Integrasikan API ke HTML yang sudah ada.
12. Jalankan test dan perbaiki bug.
13. Tulis README backend.

**Mulai dengan audit workspace terlebih dahulu. Jangan langsung membuat ulang frontend atau mengasumsikan struktur file.**
