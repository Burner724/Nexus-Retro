$ErrorActionPreference = "Stop"

$root = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$brandAssetScript = Join-Path $root "scripts\generate-brand-assets.ps1"
Set-Location $root

if (Test-Path $brandAssetScript) {
    & $brandAssetScript
}

Write-Host "Building Helix AI desktop app..." -ForegroundColor Cyan
npm.cmd run pack:win

Write-Host "Helix AI desktop build complete." -ForegroundColor Green
