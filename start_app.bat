@echo off
title Sparepart GraphRAG - Launcher
cd /d "%~dp0"

if not exist ".env" (
    echo [INFO] File .env belum ditemukan. Menyalin dari .env.example...
    copy ".env.example" ".env" >nul
    echo [PERINGATAN] Silakan isi GROQ_API_KEY dan password Neo4j di file .env terlebih dahulu!
    pause
)

if not exist "node_modules" (
    echo [INFO] Folder node_modules belum ada. Menjalankan npm install...
    call npm install --legacy-peer-deps
)

echo [1/2] Menjalankan Backend FastAPI (http://127.0.0.1:8000)...
start "Backend FastAPI" cmd /k "python -m uvicorn backend.main:app --reload --host 127.0.0.1 --port 8000"

timeout /t 2 /nobreak >nul

echo [2/2] Menjalankan Frontend Vite (http://localhost:5173)...
start "Frontend Vite" cmd /k "npx vite"

echo.
echo Aplikasi sedang berjalan!
echo - Backend : http://127.0.0.1:8000/api/health
echo - Frontend: http://localhost:5173
echo.
pause
