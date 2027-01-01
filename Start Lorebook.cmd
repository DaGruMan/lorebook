@echo off
cd /d "%~dp0"
if not exist web\page.wasm (
  echo Building the page for the first time...
  blood build page.wasm.bw_call -o web/page.wasm --emit cdylib --target wasm32-unknown-unknown --opt z --lto full || (pause & exit /b 1)
)
if not exist lorebook.exe (
  echo Building Lorebook for the first time...
  blood build lorebook.main --release -o lorebook.exe || (pause & exit /b 1)
)
start "" http://127.0.0.1:3400
lorebook.exe
pause
