#!/usr/bin/env bash
# Restore a specific backup. Usage: ./restore.sh <mongo-archive.gz> [<uploads.tar.gz>]
set -euo pipefail

ARCHIVE="${1:?Usage: restore.sh <mongo-archive.gz> [uploads.tar.gz]}"
URI="${MONGODB_URI:?MONGODB_URI not set}"

echo "[restore] restoring $ARCHIVE into $URI"
mongorestore --uri="$URI" --gzip --archive="$ARCHIVE" --drop

if [ -n "${2:-}" ]; then
  echo "[restore] restoring uploads from $2"
  tar -xzf "$2" -C "$(dirname "${LOCAL_STORAGE_DIR:-./uploads}")"
fi

echo "[restore] done"