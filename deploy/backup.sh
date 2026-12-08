#!/usr/bin/env bash
# Nightly backup of the database AND the uploaded KYC documents (the in-app backup button
# only dumps the database). Run by cron; see SETUP_VPS.md.
#   APP_DIR            app location (default /var/www/misa-membership)
#   BACKUP_ROOT        where backups are kept on this server (default /var/backups/misa)
#   KEEP_DAYS          how long to keep them (default 14)
#   OFFSITE_RSYNC_TARGET  optional, e.g. user@otherhost:/backups/misa/  -> copy off this server
set -euo pipefail
APP_DIR="${APP_DIR:-/var/www/misa-membership}"
BACKUP_ROOT="${BACKUP_ROOT:-/var/backups/misa}"
KEEP_DAYS="${KEEP_DAYS:-14}"
ENV_FILE="$APP_DIR/backend/.env"
STAMP=$(date +%Y%m%d_%H%M%S)

mkdir -p "$BACKUP_ROOT"; chmod 700 "$BACKUP_ROOT"

URL=$(grep -E '^DATABASE_URL=' "$ENV_FILE" | head -1 | cut -d= -f2- | tr -d '"')
re='^mysql://([^:]+):([^@]+)@([^:/]+):([0-9]+)/([^?]+)'
[[ $URL =~ $re ]] || { echo "Cannot parse DATABASE_URL in $ENV_FILE"; exit 1; }
DB_USER=${BASH_REMATCH[1]}; DB_PASS=${BASH_REMATCH[2]}; DB_HOST=${BASH_REMATCH[3]}
DB_PORT=${BASH_REMATCH[4]}; DB_NAME=${BASH_REMATCH[5]}

DB_OUT="$BACKUP_ROOT/db_${STAMP}.sql.gz"
MYSQL_PWD="$DB_PASS" mysqldump -h "$DB_HOST" -P "$DB_PORT" -u "$DB_USER" \
  --no-tablespaces --single-transaction --routines "$DB_NAME" | gzip > "$DB_OUT"
gzip -t "$DB_OUT"                                   # fail loudly if the file is damaged
[ "$(stat -c%s "$DB_OUT")" -gt 2000 ] || { echo "Backup suspiciously small: $DB_OUT"; exit 1; }

if [ -d "$APP_DIR/uploads" ]; then
  tar -czf "$BACKUP_ROOT/uploads_${STAMP}.tar.gz" -C "$APP_DIR" uploads
fi

find "$BACKUP_ROOT" -type f \( -name 'db_*.sql.gz' -o -name 'uploads_*.tar.gz' \) -mtime +"$KEEP_DAYS" -delete

if [ -n "${OFFSITE_RSYNC_TARGET:-}" ]; then
  rsync -az "$BACKUP_ROOT"/ "$OFFSITE_RSYNC_TARGET"/
fi
echo "$(date -Is) backup OK: $DB_OUT"
