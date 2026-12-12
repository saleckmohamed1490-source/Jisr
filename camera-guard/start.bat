@echo off
chcp 65001 >nul
cd /d "%~dp0"
set /p CG_PASSWORD=<data\password.txt
call venv\Scripts\activate.bat
python app.py
pause
