@echo off
cd /d %~dp0..\backend

if not exist .venv\Scripts\activate.bat (
  echo Backend virtual environment not found. Run scripts\setup_backend.bat first.
  exit /b 1
)

call .venv\Scripts\activate
py -m uvicorn app.main:app --port 8000 --reload
