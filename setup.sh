#!/bin/sh
# Makes your private settings files from the examples. Safe to run again: it never overwrites.
set -e
cd "$(dirname "$0")"
new() { [ -e "$2" ] || { cp "$1" "$2"; echo "made $2"; }; }
new .env.example .env
new site/site.example.json site/site.json
new config/services.example.yaml config/services.yaml
new alerts/settings.example.json alerts/settings.json
new network/names.example.json network/names.json
mkdir -p empty data/home data/storage data/network data/alerts
[ -e config/custom.js ] || : > config/custom.js
chmod 600 .env
echo "Now edit .env, site/site.json and config/services.yaml, then run: docker compose up -d"
