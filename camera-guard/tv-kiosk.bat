@echo off
chcp 65001 >nul
rem الاستخدام: tv-kiosk.bat http://192.168.1.10:8080 [اسم-الشاشة]
if "%~1"=="" (echo اكتب عنوان الخادم & exit /b 1)
set URL=%~1/tv
if not "%~2"=="" set URL=%URL%?name=%~2
set C=%ProgramFiles%\Google\Chrome\Application\chrome.exe
if not exist "%C%" set C=%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe
if not exist "%C%" set C=%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe
start "" "%C%" --kiosk --autoplay-policy=no-user-gesture-required "%URL%"
