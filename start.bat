@echo off
title EISA Ready
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed. Install it from https://nodejs.org then run this again.
  pause
  exit /b 1
)
if not exist "data\users.json" (
  echo.
  echo No logins yet. Create them first, for example:
  echo    node scripts\add-user.js admin "Your Name" YourPassword admin
  echo    node scripts\add-user.js friend "Friend Name" TheirPassword learner
  echo.
)
echo Starting EISA Ready on http://localhost:3000  ^(Ctrl+C to stop^)
node server.js
pause
