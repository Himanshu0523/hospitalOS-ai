# Run baseline ZAP scan against the local backend
$ErrorActionPreference = "Stop"
docker run --rm -v "${PWD}:/zap/wrk/:rw" `
  -t zaproxy/zap-stable zap-baseline.py `
  -t http://host.docker.internal:5000/api/v1 `
  -r zap-report.html
Write-Host "Report: zap-report.html"