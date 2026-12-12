$ErrorActionPreference = "Stop"

Write-Host "==> Running Backend CLI Tests..." -ForegroundColor Cyan
$py = Join-Path $PSScriptRoot "..\backend\.venv\Scripts\python.exe"
if (-not (Test-Path $py)) { $py = "python" }
Push-Location (Join-Path $PSScriptRoot "..\backend")
& $py -m unittest discover -s tests -v
$beCode = $LASTEXITCODE
Pop-Location
if ($beCode -ne 0) {
    Write-Host "Backend tests failed!" -ForegroundColor Red
    exit $beCode
}

Write-Host "==> Running Frontend Typecheck & Tests..." -ForegroundColor Cyan
Push-Location (Join-Path $PSScriptRoot "..\frontend")
npm run typecheck
$tcCode = $LASTEXITCODE
if ($tcCode -ne 0) {
    Pop-Location
    Write-Host "Frontend typecheck failed!" -ForegroundColor Red
    exit $tcCode
}
npm test
$feCode = $LASTEXITCODE
Pop-Location
if ($feCode -ne 0) {
    Write-Host "Frontend tests failed!" -ForegroundColor Red
    exit $feCode
}

Write-Host "==> All backend & frontend tests passed!" -ForegroundColor Green
