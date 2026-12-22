@echo off
chcp 65001 >nul
title Cerise
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Il manque Node.js. Installe-le depuis https://nodejs.org puis relance ce fichier.
  start "" https://nodejs.org/fr/download
  pause
  exit /b
)
node server.js
if errorlevel 1 pause
