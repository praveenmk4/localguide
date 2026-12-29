#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
for file in gps.js voice.js restaurants.js leaflet.js cloud/login.js; do node --check "$file"; done
node --check cloud/nearby.mjs
node cloud/build.mjs
node cloud/nearby.test.mjs
