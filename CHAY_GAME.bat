@echo off
setlocal
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  if exist "C:\Program Files\nodejs\node.exe" (
    set "PATH=C:\Program Files\nodejs;%PATH%"
  ) else (
    echo [LOI] May ban chua cai Node.js. Vui long tai Node.js LTS tai https://nodejs.org roi chay lai file nay!
    pause
    exit /b 1
  )
)

if not exist "server\node_modules" (
  echo Dang cai thu vien cho server...
  call npm --prefix server install --omit=dev
  if errorlevel 1 (
    echo [LOI] Cai thu vien that bai!
    pause
    exit /b 1
  )
)

if not exist "client\dist\index.html" (
  echo Dang cai va build giao dien...
  call npm --prefix client install && call npm --prefix client run build
)

if not exist "server\dist\server\src\index.js" (
  echo Dang build server...
  call npm --prefix server install && call npm --prefix server run build
)

echo.
echo ==================================================
echo   CAO TY PHU VIET NAM DANG CHAY TAI:
echo   http://localhost:3001
echo ==================================================
echo.
start "" "http://localhost:3001"
node "server\dist\server\src\index.js"
pause
