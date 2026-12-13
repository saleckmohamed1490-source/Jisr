@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo === تركيب حارس الكاميرا ===
where python >nul 2>nul || (echo ثبّت Python 3.10+ من python.org وفعّل Add to PATH ثم أعد التشغيل & pause & exit /b 1)
if not exist venv python -m venv venv
call venv\Scripts\activate.bat
python -m pip install --upgrade pip
pip install -r requirements.txt || (echo فشل التثبيت، تحقق من الإنترنت & pause & exit /b 1)
if not exist data mkdir data
if not exist data\password.txt (
  set /p PW=اختر كلمة مرور للتطبيق: 
  >data\password.txt echo %PW%
)
echo.
set /p AUTO=تشغيل التطبيق تلقائيا عند فتح الحاسوب؟ (y/n): 
if /i "%AUTO%"=="y" schtasks /create /tn "CameraGuard" /tr "\"%~dp0start.bat\"" /sc onstart /ru SYSTEM /rl HIGHEST /f
echo تم. شغّل start.bat ثم افتح http://localhost:8080
pause
