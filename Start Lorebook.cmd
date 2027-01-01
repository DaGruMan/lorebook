@echo off
cd /d "%~dp0"
if not exist lorebook.exe (
  echo Building Lorebook for the first time...
  blood build lorebook.main --release -o lorebook.exe || (pause & exit /b 1)
)
start "" http://127.0.0.1:3400
lorebook.exe
pause
