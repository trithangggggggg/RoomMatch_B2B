@echo off
chcp 65001 >nul
title [RoomMatch] One-Click Local Runner
cd /d "%~dp0"

echo =======================================================
echo             ROOMMATCH - LOCAL RUNNER
echo =======================================================
echo.

if not exist "%~dp0server\gradlew.bat" (
    echo [LOI] Khong tim thay server\gradlew.bat
    pause
    exit /b 1
)

if not exist "%~dp0client\package.json" (
    echo [LOI] Khong tim thay client\package.json
    pause
    exit /b 1
)

echo [1/2] Dang khoi dong Backend Spring Boot (Port 8080)...
start "RoomMatch Backend (Spring Boot :8080)" /D "%~dp0server" cmd /k "gradlew.bat bootRun"

echo [2/2] Dang khoi dong Frontend React Vite (Port 5173)...
start "RoomMatch Frontend (Vite :5173)" /D "%~dp0client" cmd /k "npm.cmd run dev"

echo.
echo =======================================================
echo  Da gui lenh khoi dong FE va BE.
echo  - Frontend: http://localhost:5173
echo  - Backend : http://localhost:8080
echo.
echo  Backend can MySQL va cac bien moi truong trong .env.
echo  Hay kiem tra cua so Backend neu ung dung khong khoi dong.
echo =======================================================
echo.
pause
