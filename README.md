# ToyotaPart — Neo4j + GDS GraphRAG

Aplikasi asisten tanya jawab sparepart otomotif dan kompatibilitas komponen berbasis **Knowledge Graph (Neo4j + Graph Data Science)** dan **GraphRAG (Text-to-Cypher)** dengan antarmuka dashboard split-screen interaktif.

---

## Fitur Utama

- **Visualisasi Subgraf & Evidence Interaktif**
  - Menampilkan graf pengetahuan secara dinamis berdasarkan hasil query Cypher.
  - Mendukung 8 label entitas: `Perusahaan`, `Merek`, `Model`, `Varian`, `Komponen`, `Kategori`, `Pemasok`, dan `Bengkel`.
  - Kontrol zoom, fit-to-screen, toggle **Edge Labels**, dan **GDS Metrics**.
- **Node Inspector**
  - Menampilkan detail properti node yang dipilih (`id`, `kode_part`, `nama`, `harga`, `pagerank`, dan `komunitas`).
- **Cypher Pembentuk Graf**
  - Menampilkan query Cypher aktif yang membentuk subgraf beserta tombol **Salin**.
- **Asisten Tanya Jawab Sparepart & Kompatibilitas**
  - Menggunakan alur **Text-to-Cypher** dan **GraphRAG** (via Groq LLM) untuk menjawab pertanyaan seputar kompatibilitas suku cadang, rantai pemasok, estimasi harga, dan metrik graf.
  - Dilengkapi contoh pertanyaan cepat (*quick prompts*) dan tombol **Reset Chat**.
- **Skema Graf & Properti Neo4j**
  - Modal khusus untuk melihat tipe node, properti utama, dan daftar relasi (`MEMILIKI_MEREK`, `MEMPRODUKSI`, `MEMILIKI_VARIAN`, `MEMAKAI_KOMPONEN`, `KOMPATIBEL_DENGAN`, `DIPASOK_OLEH`, `TERMASUK_DALAM`, `DISTRIBUSI_KE`).
- **Mode Terang & Gelap (Light / Dark Mode)**
  - Dukungan tema terang dan gelap melalui tombol toggle di header.

---

## Teknologi yang Digunakan

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS, Lucide React
- **Server Proxy / Dev:** Node.js, Express, `tsx` (`server.ts`)
- **Backend API:** Python, FastAPI, Uvicorn, Pydantic
- **Database & Graph:** Neo4j (`neo4j` Python driver)
- **LLM:** Groq API (`groq`)

---

## Struktur Proyek

```text
uasbdg/
├── backend/                  # Backend FastAPI & GraphRAG
│   ├── main.py               # Entry point FastAPI
│   ├── config.py             # Konfigurasi environment (Groq, Neo4j, CORS)
│   ├── database.py           # Koneksi & eksekusi query Neo4j
│   ├── cypher_generator.py   # Generator query Cypher dari pertanyaan user
│   ├── cypher_validator.py   # Validasi query Cypher
│   ├── graph_builder.py      # Pembentuk struktur nodes & edges untuk frontend
│   ├── groq_service.py       # Integrasi Groq LLM
│   ├── answer_service.py     # Penyusun jawaban akhir berbasis hasil graf
│   ├── prompts.py            # Prompt template LLM
│   ├── schemas.py            # Skema request/response Pydantic
│   └── templates.py          # Template query/respons
├── src/                      # Frontend React + TypeScript
│   ├── App.tsx               # Komponen utama dashboard split-screen
│   ├── components/           # ChatPanel, GraphCanvas, SchemaModal, dll.
│   └── data/                 # Data awal & tipe knowledgeGraph
├── tests/                    # Unit/integration tests backend (pytest)
├── server.ts                 # Server Express + Vite middleware
├── package.json              # Dependency & script Node.js
├── requirements.txt          # Dependency Python
├── start_app.bat             # Script untuk menjalankan aplikasi di Windows
└── .env.example              # Contoh konfigurasi environment
```

---

## Cara Menjalankan

### 1. Prasyarat
- **Node.js** (v18+ disarankan)
- **Python** (3.10+ disarankan)
- **Neo4j** (lokal atau AuraDB) yang sudah terisi data graf
- **Groq API Key**

### 2. Konfigurasi Environment
Salin file `.env.example` menjadi `.env`, lalu isi kredensial Neo4j dan Groq API:

```env
GROQ_API_KEY=your_groq_api_key
GROQ_MODEL=qwen/qwen3.8-27b
NEO4J_URI=bolt://localhost:7687
NEO4J_USERNAME=neo4j
NEO4J_PASSWORD=your_neo4j_password
NEO4J_DATABASE=neo4j
```

### 3. Instalasi Dependency
Install dependency frontend dan backend:

```powershell
npm install
pip install -r requirements.txt
```

### 4. Menjalankan Aplikasi
Anda dapat menjalankan aplikasi menggunakan script `start_app.bat` di Windows, atau menjalankannya secara terpisah di dua terminal:

**Terminal 1 (Backend FastAPI):**
```powershell
uvicorn backend.main:app --host 127.0.0.1 --port 8000 --reload
```

**Terminal 2 (Frontend):**
```powershell
npm run dev
```
