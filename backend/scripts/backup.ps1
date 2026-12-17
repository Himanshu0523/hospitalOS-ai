
$ErrorActionPreference = "Stop"

$date = Get-Date -Format "yyyyMMdd-HHmmss"
$backupRoot = if ($env:BACKUP_DIR) { $env:BACKUP_DIR } else { "D:\backups\hospitalos" }
$keepDays = if ($env:KEEP_DAYS) { [int]$env:KEEP_DAYS } else { 14 }
$uri = if ($env:MONGODB_URI) { $env:MONGODB_URI } else { "mongodb://127.0.0.1:27017/hospitalos" }
$uploads = if ($env:LOCAL_STORAGE_DIR) { $env:LOCAL_STORAGE_DIR } else { ".\uploads" }

New-Item -ItemType Directory -Path "$backupRoot\mongo", "$backupRoot\uploads" -Force | Out-Null

$archive = "$backupRoot\mongo\hospitalos-$date.archive.gz"
if (Get-Command mongodump -ErrorAction SilentlyContinue) {
    mongodump --uri="$uri" --gzip --archive="$archive"
} else {
    docker exec hospitalos-mongo mongodump --uri="$uri" --gzip --archive="/tmp/hospitalos-$date.archive.gz"
    docker cp "hospitalos-mongo:/tmp/hospitalos-$date.archive.gz" "$archive"
    docker exec hospitalos-mongo rm -f "/tmp/hospitalos-$date.archive.gz"
}

if (Test-Path $uploads) {
    tar -czf "$backupRoot\uploads\uploads-$date.tar.gz" $uploads
}

Get-ChildItem "$backupRoot\mongo" -Filter "*.archive.gz" | Where-Object { $_.LastWriteTime -lt (Get-Date).AddDays(-$keepDays) } | Remove-Item -Force
Get-ChildItem "$backupRoot\uploads" -Filter "*.tar.gz" | Where-Object { $_.LastWriteTime -lt (Get-Date).AddDays(-$keepDays) } | Remove-Item -Force

Write-Host "[backup] Done: $archive"