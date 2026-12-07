@echo off
rem Serves the website at http://localhost:8765 with correct file types (needs Python).
cd /d "%~dp0"
start "" cmd /c "timeout /t 2 >nul & start http://localhost:8765"
where python >nul 2>nul && (python tools\serve.py 8765) || (py tools\serve.py 8765)
pause
