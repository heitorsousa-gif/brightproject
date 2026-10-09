@echo off
cd /d "%~dp0"
python dev.py testar
if errorlevel 1 pause
