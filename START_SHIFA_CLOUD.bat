@echo off
chcp 65001 >nul
title ShifaCloud Medical SaaS - Local Server
cd /d "%~dp0"

echo ===================================================================
echo   شفاء كلاود (ShifaCloud Medical SaaS) - تشغيل الخوادم المحلية
echo ===================================================================
echo.

if not exist "apps\web\.next\BUILD_ID" (
  echo [1/3] جاري بناء النسخة السريعة لأول مرة...
  call npm.cmd run build
)

echo [2/3] تشغيل خادم البث اللحظي لطابور الانتظار على المنفذ 4001...
start "ShifaCloud Realtime Worker (4001)" cmd /k "cd /d "%~dp0" && npm.cmd run start --workspace=@shifa/realtime-worker"

echo [3/3] تشغيل منصة شفاء كلاود على المنفذ 3000...
timeout /t 2 /nobreak >nul
start "" "http://127.0.0.1:3000"
call npm.cmd run start --workspace=@shifa/web
