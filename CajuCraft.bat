@echo off
cd /d "%~dp0"
where pythonw >nul 2>nul && (start "" pythonw -m brightlauncher gui & exit /b)
where py >nul 2>nul && (py -m brightlauncher gui & exit /b)
python -m brightlauncher gui
if errorlevel 1 pause
