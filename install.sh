#!/bin/bash
git pull
npm install
npm run build
cp ./Caddyfile /etc/caddy/Caddyfile
systemctl reload caddy
echo "Done, now restart the server"
