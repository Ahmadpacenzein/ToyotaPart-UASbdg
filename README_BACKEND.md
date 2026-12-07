# Panduan Menjalankan Backend Sparepart GraphRAG (Neo4j Desktop + Groq)

## 1. Prasyarat
- **Python 3.11+** (teruji pada Python 3.15)
- **Neo4j Desktop** terpasang dan memiliki database graf sparepart
- **Groq API Key** aktif dari [Groq Console](https://console.groq.com/)

> **Catatan:** Aplikasi lokal tidak memerlukan Docker jika Neo4j Desktop sudah berjalan.

---

## 2. Menjalankan DBMS di Neo4j Desktop
1. Buka **Neo4j Desktop**.
2. Pilih project dan DBMS lokal Anda, lalu klik **Start** hingga status berubah menjadi **Running**.
3. Klik **Connection details** (atau ikon titik tiga -> *Manage*) untuk melihat:
   - **Bolt URI** (default: `bolt://localhost:7687`)
   - **Username** (default: `neo4j`)
   - **Password** (password yang Anda atur saat membuat DBMS)
   - **Database name** (default: `neo4j`)

---

## 3. Setup Virtual Environment & Dependencies
Jalankan perintah berikut di root folder proyek:

```powershell
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

---

## 4. Konfigurasi `.env` Lokal
Salin `.env.example` menjadi `.env`:

```powershell
Copy-Item .env.example .env
```

Lalu buka `.env` dan isi nilai aktual Anda:
- `GROQ_API_KEY`: masukkan Groq API key baru Anda.
- `GROQ_MODEL`: `qwen/qwen3.8-27b`
- `NEO4J_URI`: `bolt://localhost:7687` (sesuaikan port jika berbeda)
- `NEO4J_USERNAME`: `neo4j`
- `NEO4J_PASSWORD`: password DBMS Neo4j Desktop Anda
- `NEO4J_DATABASE`: `neo4j`

> **Peringatan Keamanan:** File `.env` berisi kredensial rahasia. Jangan pernah membagikan atau meng-commit `.env` ke Git.

---

## 5. Menjalankan Backend & Frontend
Jalankan backend FastAPI:
```powershell
uvicorn backend.main:app --reload --host 127.0.0.1 --port 8000
```

Uji endpoint health di browser atau terminal:
```powershell
Invoke-RestMethod http://127.0.0.1:8000/api/health
```

Jalankan frontend Vite di terminal terpisah:
```powershell
npm run dev
```
Frontend akan otomatis meneruskan request `/api/*` ke backend FastAPI di `http://127.0.0.1:8000`.

---

## 6. Mengatasi Masalah Koneksi Umum
- **Neo4j `disconnected`**: Pastikan DBMS di Neo4j Desktop berstatus **Running** dan port pada `NEO4J_URI` sesuai.
- **Autentikasi Neo4j gagal**: Periksa ulang `NEO4J_USERNAME` dan `NEO4J_PASSWORD` di `.env`.
- **Groq `not_configured` / `401`**: Pastikan `GROQ_API_KEY` di `.env` valid dan belum kedaluwarsa.
