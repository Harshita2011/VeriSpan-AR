$ErrorActionPreference = "Stop"

$RootDir = Split-Path -Parent $PSScriptRoot
Push-Location $RootDir
try {
  node scripts/check-env.mjs
  if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

  $VenvPy = Join-Path $RootDir ".venv\Scripts\python.exe"
  if (-not (Test-Path $VenvPy)) {
    Write-Error "Missing Python virtual environment at .venv\Scripts\python.exe"
    exit 1
  }

  & $VenvPy -m pytest oracle
  exit $LASTEXITCODE
}
finally {
  Pop-Location
}
