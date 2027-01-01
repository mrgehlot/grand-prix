#!/bin/sh
# Rebuilds the website's scripts after a change in site/src: sh site/src/build.sh (needs npm install first)
cd "$(dirname "$0")/../.." && rm -rf site/js && node_modules/.bin/rolldown site/src/main.js --dir site/js --format es --minify --entry-file-names '[name].js' --chunk-file-names '[name].js' && ls -la site/js
