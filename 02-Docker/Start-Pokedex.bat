@echo off
setlocal
cd /d "%~dp0"
docker info >nul 2>&1
if errorlevel 1 (
  echo Open Docker Desktop in Linux container mode, wait for it to start, then try again.
  pause
  exit /b 1
)
echo Starting Pokedex. The first run downloads Python inside Docker.
docker compose up -d --wait
if errorlevel 1 (
  docker compose logs --tail 15
  echo Check the error above and START-HERE.txt.
  pause
  exit /b 1
)
start "" "http://localhost:8000"
echo On your iPad, open the address for your home Wi-Fi or Ethernet adapter:
powershell.exe -NoProfile -Command "Get-NetIPConfiguration | Where-Object { $_.IPv4DefaultGateway } | ForEach-Object { foreach ($ip in $_.IPv4Address) { Write-Host $_.InterfaceAlias ('http://' + $ip.IPAddress + ':8000') } }"
echo You can close this window. Docker keeps the tracker running.
pause
