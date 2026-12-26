#!/bin/bash
set -e
git pull
pnpm install
cd pnpm 
pnpm run build
cp ./Caddyfile /etc/caddy/Caddyfile
systemctl reload caddy
echo "Done, now restart the server"
