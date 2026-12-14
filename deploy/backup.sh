#!/usr/bin/env bash
# Nightly backup of the database AND the uploaded KYC documents (the in-app backup button
# only dumps the database). Run by cron; see SETUP_VPS.md.
#   APP_DIR            app location (default /var/www/misa-membership)
#   BACKUP_ROOT        where backups are kept on this server (default /var/backups/misa)
#   KEEP_DAYS          how long to keep the DATABASE backups (default 14). They are small (a few MB).
#   UPLOADS_EVERY      how often to archive the uploaded documents: weekly (default, Sundays), daily or never.
#                      The archive is a full copy of uploads/, so daily copies would fill the disk as documents grow.
#   UPLOADS_KEEP       how many uploads archives to keep (default 2, the newest ones)
#   OFFSITE_RSYNC_TARGET  optional, e.g. user@otherhost:/backups/misa/  -> copy off this server
#   BACKUP_PASSPHRASE  optional (16+ characters). When set, backups are encrypted (AES-256) and end in .enc.
#                      Keep the passphrase somewhere safe OFF this server: without it the backups cannot be opened.
#                      Open one with:  openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 -pass env:BACKUP_PASSPHRASE -in FILE.enc | gunzip > restored.sql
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

PASS="${BACKUP_PASSPHRASE:-}"
if [ -n "$PASS" ] && [ "${#PASS}" -lt 16 ]; then echo "BACKUP_PASSPHRASE must be at least 16 characters"; exit 1; fi
if [ -n "$PASS" ]; then EXT=".enc"; else EXT=""; fi
# encrypt_if_set: passes data through unchanged unless BACKUP_PASSPHRASE is set
encrypt_if_set() {
  if [ -n "$PASS" ]; then BACKUP_PASSPHRASE="$PASS" openssl enc -aes-256-cbc -pbkdf2 -iter 200000 -salt -pass env:BACKUP_PASSPHRASE; else cat; fi
}
decrypt_if_set() {
  if [ -n "$PASS" ]; then BACKUP_PASSPHRASE="$PASS" openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 -pass env:BACKUP_PASSPHRASE; else cat; fi
}

DB_OUT="$BACKUP_ROOT/db_${STAMP}.sql.gz${EXT}"
MYSQL_PWD="$DB_PASS" mysqldump -h "$DB_HOST" -P "$DB_PORT" -u "$DB_USER" \
  --no-tablespaces --single-transaction --routines "$DB_NAME" | gzip | encrypt_if_set > "$DB_OUT"
chmod 600 "$DB_OUT"
decrypt_if_set < "$DB_OUT" | gzip -t                  # fail loudly if the file is damaged (or the passphrase is wrong)
[ "$(stat -c%s "$DB_OUT")" -gt 2000 ] || { echo "Backup suspiciously small: $DB_OUT"; exit 1; }

UPLOADS_EVERY="${UPLOADS_EVERY:-weekly}"
UPLOADS_KEEP="${UPLOADS_KEEP:-2}"
have_uploads_archive=$(find "$BACKUP_ROOT" -maxdepth 1 -type f -name 'uploads_*.tar.gz*' | head -1)
do_uploads=no
case "$UPLOADS_EVERY" in
  daily) do_uploads=yes ;;
  weekly) { [ "$(date +%u)" = 7 ] || [ -z "$have_uploads_archive" ]; } && do_uploads=yes ;;
  never) do_uploads=no ;;
  *) echo "UPLOADS_EVERY must be weekly, daily or never"; exit 1 ;;
esac
if [ "$do_uploads" = yes ] && [ -d "$APP_DIR/uploads" ]; then
  # Never fill the disk: the archive needs about the size of uploads/; keep 1 GB spare for the other apps.
  need_kb=$(( $(du -sk "$APP_DIR/uploads" | cut -f1) + 1048576 ))
  free_kb=$(df -Pk "$BACKUP_ROOT" | awk 'NR==2{print $4}')
  if [ "$free_kb" -lt "$need_kb" ]; then
    echo "WARNING: uploads archive skipped, not enough free disk ($((free_kb/1024)) MB free, $((need_kb/1024)) MB needed)"
  else
    tar -czf - -C "$APP_DIR" uploads | encrypt_if_set > "$BACKUP_ROOT/uploads_${STAMP}.tar.gz${EXT}"
    chmod 600 "$BACKUP_ROOT/uploads_${STAMP}.tar.gz${EXT}"
  fi
fi

# Database backups: keep KEEP_DAYS days. Uploads archives: keep the newest UPLOADS_KEEP.
find "$BACKUP_ROOT" -maxdepth 1 -type f -name 'db_*.sql.gz*' -mtime +"$KEEP_DAYS" -delete
ls -1t "$BACKUP_ROOT"/uploads_*.tar.gz* 2>/dev/null | tail -n +$((UPLOADS_KEEP + 1)) | xargs -r rm -f

if [ -n "${OFFSITE_RSYNC_TARGET:-}" ]; then
  rsync -az "$BACKUP_ROOT"/ "$OFFSITE_RSYNC_TARGET"/
fi
echo "$(date -Is) backup OK: $DB_OUT ($(du -h "$DB_OUT" | cut -f1)); all MISA backups now use $(du -sh "$BACKUP_ROOT" | cut -f1)"
