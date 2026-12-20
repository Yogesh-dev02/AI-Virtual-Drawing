@echo off
cd /d "%~dp0"
echo Open http://localhost:8000 in your browser.
where py >nul 2>&1
if %errorlevel%==0 (
  py -m http.server 8000
) else (
  python -m http.server 8000
)
pause
