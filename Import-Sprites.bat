@echo off
setlocal
cd /d "%~dp0"
docker run --rm -v "%cd%:/project" -w /project python:3.12-slim python -B app/import_sprites.py
if errorlevel 1 goto end
docker compose restart tracker
echo Reload the tracker after starting it.
:end
pause
