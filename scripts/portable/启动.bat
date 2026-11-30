@echo off
rem juya-news-card portable launcher (ASCII only: safe under any console code page)
chcp 65001 >nul
title juya-news-card portable
cd /d "%~dp0"

if not exist "runtime\node.exe" goto :broken
if not exist "app\server.js" goto :broken

"runtime\node.exe" "launcher.mjs"
set "EXITCODE=%ERRORLEVEL%"

echo.
if not "%EXITCODE%"=="0" echo [juya-news-card] Startup failed. See the messages above for details.
echo [juya-news-card] Server stopped. You can close this window.
echo.
pause
exit /b %EXITCODE%

:broken
echo [juya-news-card] Package is incomplete (missing runtime\node.exe or app\server.js).
echo Please re-extract the full zip package.
echo.
pause
exit /b 1
