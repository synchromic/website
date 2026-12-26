#!/bin/bash
set -e
git pull
pnpm install
pnpm -C server install 
pnpm run build
cp ./Caddyfile /etc/caddy/Caddyfile
systemctl reload caddy
echo "Done, now restart the server"
