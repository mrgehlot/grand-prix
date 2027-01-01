@echo off
rem Double-click to play. Keep this window open while friends are racing.
title Grand Prix
cd /d "%~dp0"
set "NODE=runtime\node.exe"
if exist "%NODE%" goto play
set "NODE=node"
where node >nul 2>nul
if errorlevel 1 echo The source code needs Node.js from https://nodejs.org. The ready-to-play download does not.& pause & exit /b 1
if not exist node_modules call npm install
call npx vite build
if errorlevel 1 pause & exit /b 1
:play
if not defined GP_QUIET start "" /b cmd /c "ping -n 3 127.0.0.1 >nul & start http://localhost:5200"
"%NODE%" server\server.mjs
if errorlevel 1 pause
