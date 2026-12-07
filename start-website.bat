@echo off
rem Serves the website at http://localhost:8765 (needs Python).
cd /d "%~dp0web"
start "" cmd /c "timeout /t 2 >nul & start http://localhost:8765"
where python >nul 2>nul && (python -m http.server 8765) || (py -m http.server 8765)
pause
