$ErrorActionPreference = "Stop"

$env:NODE_ENV = "test"
$env:MONGODB_URI = "mongodb://127.0.0.1:27017/hospitalos_test?replicaSet=rs0"
$env:JWT_ACCESS_SECRET = "test-aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"
$env:JWT_REFRESH_SECRET = "test-bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"
$env:PHI_ENCRYPTION_KEY = "cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc"
$env:STORAGE_PROVIDER = "local"

Write-Host "`n── Running full test suite ──`n"
npm test

Write-Host "`n── Test files ──"
Get-ChildItem tests -Recurse -Filter *.test.js | Select-Object -ExpandProperty FullName 