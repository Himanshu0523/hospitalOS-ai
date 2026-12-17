$ErrorActionPreference = "Stop"

$date = Get-Date -Format "yyyyMMdd-HHmmss"
$backupDir = Join-Path $env:TEMP "hospitalos-backup-test-$date"
New-Item -ItemType Directory -Path "$backupDir\mongo", "$backupDir\uploads" -Force | Out-Null

$hasLocalTools = (Get-Command mongosh -ErrorAction SilentlyContinue) -and
                 (Get-Command mongodump -ErrorAction SilentlyContinue) -and
                 (Get-Command mongorestore -ErrorAction SilentlyContinue)

function Invoke-MongoEval([string]$js) {
    if ($hasLocalTools) {
        return (mongosh "mongodb://127.0.0.1:27017/hospitalos" --quiet --eval $js)
    }
    return (docker exec hospitalos-mongo mongosh "mongodb://127.0.0.1:27017/hospitalos" --quiet --eval $js)
}

Write-Host "1. Creating marker document in hospitalos DB..."
$marker = "backup-test-$date"
Invoke-MongoEval "db.markers.insertOne({ name: '$marker', createdAt: new Date() })" | Out-Null

Write-Host "2. Running MongoDB + uploads backup..."
$archive = Join-Path $backupDir "mongo\hospitalos-$date.archive.gz"
if ($hasLocalTools) {
    mongodump --uri="mongodb://127.0.0.1:27017/hospitalos" --gzip --archive="$archive"
} else {
    docker exec hospitalos-mongo mongodump --uri="mongodb://127.0.0.1:27017/hospitalos" --gzip --archive="/tmp/hospitalos-$date.archive.gz"
    docker cp "hospitalos-mongo:/tmp/hospitalos-$date.archive.gz" "$archive"
    docker exec hospitalos-mongo rm -f "/tmp/hospitalos-$date.archive.gz"
}

if (Test-Path ".\uploads") {
    tar -czf (Join-Path $backupDir "uploads\uploads-$date.tar.gz") uploads
}

Write-Host "3. Deleting marker to verify restore..."
Invoke-MongoEval "db.markers.deleteMany({ name: '$marker' })" | Out-Null
$count = (Invoke-MongoEval "db.markers.countDocuments({ name: '$marker' })" | Select-Object -Last 1).ToString().Trim()
if ($count -ne "0") { throw "Marker was not deleted (count=$count)" }

Write-Host "4. Restoring from $archive..."
if ($hasLocalTools) {
    mongorestore --uri="mongodb://127.0.0.1:27017/hospitalos" --gzip --archive="$archive"
} else {
    docker cp "$archive" "hospitalos-mongo:/tmp/hospitalos-$date.archive.gz"
    docker exec hospitalos-mongo mongorestore --uri="mongodb://127.0.0.1:27017/hospitalos" --gzip --archive="/tmp/hospitalos-$date.archive.gz"
    docker exec hospitalos-mongo rm -f "/tmp/hospitalos-$date.archive.gz"
}

Write-Host "5. Verifying marker was restored..."
$restoredCount = (Invoke-MongoEval "db.markers.countDocuments({ name: '$marker' })" | Select-Object -Last 1).ToString().Trim()
if ($restoredCount -ne "1") { throw "Restore failed - marker not found (count=$restoredCount)" }

Write-Host "6. Cleaning up test marker and temp archive..."
Invoke-MongoEval "db.markers.deleteMany({ name: '$marker' })" | Out-Null
Remove-Item -Recurse -Force $backupDir

Write-Host "Backup + restore test passed."