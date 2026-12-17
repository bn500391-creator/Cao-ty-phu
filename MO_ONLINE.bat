@echo off
setlocal
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  if exist "C:\Program Files\nodejs\node.exe" (
    set "PATH=C:\Program Files\nodejs;%PATH%"
  ) else (
    echo [LOI] May ban chua cai Node.js. Tai tai https://nodejs.org roi thu lai!
    pause
    exit /b 1
  )
)

if not exist "server\node_modules" (
  echo Dang cai thu vien cho server...
  call npm --prefix server install --omit=dev
  if errorlevel 1 (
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

if not exist "%USERPROFILE%\.ssh" mkdir "%USERPROFILE%\.ssh"
if not exist "%USERPROFILE%\.ssh\caotyphu_tunnel" (
  echo Dang tao khoa ket noi bao mat lan dau...
  ssh-keygen -t ed25519 -N "" -f "%USERPROFILE%\.ssh\caotyphu_tunnel" -q
)

echo Khoi dong may chu Cao Ty Phu (port 3001)...
start "Cao Ty Phu Server" /min cmd /c "node server\dist\server\src\index.js"

timeout /t 2 /nobreak >nul
echo.
echo ============================================================
echo   DANG MO LINK CHOI ONLINE CHO BAN BE (GIU CUA SO NAY MO)
echo   Copy dong link https://....free.pinggy.net ben duoi
echo   gui cho ban be la choi chung duoc ngay!
echo   (Dong cua so nay khi choi xong.)
echo ============================================================
echo.

ssh -T -p 443 -i "%USERPROFILE%\.ssh\caotyphu_tunnel" -o BatchMode=yes -o ServerAliveInterval=25 -o StrictHostKeyChecking=no -R0:127.0.0.1:3001 a.pinggy.io
pause
