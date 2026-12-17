#!/usr/bin/env bash
# Nightly MongoDB + uploads backup. Run via cron/systemd timer.
# Requires: mongodump, tar, gzip.
set -euo pipefail

DATE=$(date +%Y%m%d-%H%M%S)
BACKUP_ROOT="${BACKUP_DIR:-/backups/hospitalos}"
KEEP_DAYS="${KEEP_DAYS:-14}"
URI="${MONGODB_URI:?MONGODB_URI not set}"
UPLOADS="${LOCAL_STORAGE_DIR:-./uploads}"

mkdir -p "$BACKUP_ROOT/mongo" "$BACKUP_ROOT/uploads"

echo "[backup] $(date) — starting"

# MongoDB — archived, gzipped
mongodump --uri="$URI" --gzip --archive="$BACKUP_ROOT/mongo/hospitalos-$DATE.archive.gz"

# Local uploads (if using local storage)
if [ -d "$UPLOADS" ]; then
  tar -czf "$BACKUP_ROOT/uploads/uploads-$DATE.tar.gz" -C "$(dirname "$UPLOADS")" "$(basename "$UPLOADS")"
fi

# Prune old
find "$BACKUP_ROOT/mongo"   -name '*.archive.gz' -mtime +"$KEEP_DAYS" -delete
find "$BACKUP_ROOT/uploads" -name '*.tar.gz'     -mtime +"$KEEP_DAYS" -delete

echo "[backup] $(date) — done: $BACKUP_ROOT/mongo/hospitalos-$DATE.archive.gz"