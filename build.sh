#!/bin/sh
# Builds the page (WebAssembly) and the server.
set -e
cd "$(dirname "$0")"
blood build page.wasm.bw_call -o web/page.wasm --emit cdylib --target wasm32-unknown-unknown --opt z --lto full
blood build lorebook.main --release -o lorebook
