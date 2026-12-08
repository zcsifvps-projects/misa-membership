#!/usr/bin/env bash
# One-command update on the server:  bash deploy/deploy.sh
# Takes a backup first, pulls the latest code from git, rebuilds, reloads the app.
set -euo pipefail
APP_DIR="${APP_DIR:-/var/www/misa-membership}"
cd "$APP_DIR"

echo "== 1/6 backup =="
bash deploy/backup.sh

echo "== 2/6 pull latest code =="
git pull --ff-only

echo "== 3/6 frontend =="
cd frontend
npm install --legacy-peer-deps
npm run build            # output: frontend/dist (served by nginx)
cd ..

echo "== 4/6 backend =="
cd backend
npm install --legacy-peer-deps
npx prisma generate
# Never add --accept-data-loss here. If a schema change would delete data, this stops and asks.
npx prisma db push
npm run build            # output: backend/dist
cd ..

echo "== 5/6 reload app =="
pm2 startOrReload deploy/ecosystem.config.js --update-env
pm2 save

echo "== 6/6 health check =="
sleep 3
curl -fsS http://127.0.0.1:3002/api/health && echo
pm2 status misa-server
