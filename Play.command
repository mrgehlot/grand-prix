#!/bin/zsh
# Double-click to play. Keep this window open while friends are racing.
cd "$(dirname "$0")"
if [ -d runtime ]; then NODE="./runtime/node-$(uname -m)"
else # a copy of the source code: build it with your own Node.js
  NODE=node
  if ! command -v node >/dev/null; then echo "The source code needs Node.js from https://nodejs.org. The ready-to-play download does not."; read -k1; exit 1; fi
  if [ ! -d node_modules ]; then npm install || { read -k1; exit 1; }; fi
  npx vite build || { echo "The game could not be built."; read -k1; exit 1; }
fi
[ -n "$GP_QUIET" ] || (sleep 1.5; open "http://localhost:5200") &
"$NODE" server/server.mjs || read -k1
