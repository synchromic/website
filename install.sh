#!/bin/bash
set -e
git pull
pnpm install
cd server && pnpm install 
pnpm run build
cp ./Caddyfile /etc/caddy/Caddyfile
systemctl reload caddy
echo "Done, now restart the server"
