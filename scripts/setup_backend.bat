@echo off
cd /d %~dp0..\backend

if not exist .venv (
  py -m venv .venv
)

call .venv\Scripts\activate
python -m pip install --upgrade pip
pip install -r requirements.txt

echo Backend virtual environment is ready.
