@echo off
cd /d C:\Cine\local-server

echo ==============================
echo 🎬 CINEROOM - INICIANDO SISTEMA
echo ==============================

echo.
echo 📦 Instalando dependencias (se necessario)...
call npm install

echo.
echo 🚀 Iniciando servidor local...
start cmd /k "npm start"

echo.
echo ⏳ Aguardando servidor subir...
timeout /t 5 >nul

echo.
echo 🌍 Iniciando NGROK...
start cmd /k "ngrok.exe http 4000"

echo.
echo ==============================
echo ✅ SISTEMA INICIADO
echo ==============================
pause