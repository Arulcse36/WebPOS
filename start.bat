@echo off
title TODO MERN Application

echo Starting Backend...
start "TODO Backend" cmd /k "cd /d %~dp0server && npm start"

timeout /t 2 /nobreak >nul

echo Starting Frontend...
start "TODO Frontend" cmd /k "cd /d %~dp0todo && npm run dev"

echo.
echo TODO application is starting...