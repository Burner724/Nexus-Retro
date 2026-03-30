$ErrorActionPreference = "Stop"

$root = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$source = Join-Path $root "vscode-companion"

if (-not (Test-Path $source)) {
    throw "VS Code companion folder not found: $source"
}

$extensionsRoot = Join-Path $env:USERPROFILE ".vscode\extensions"
$target = Join-Path $extensionsRoot "helix-local.helix-personal-0.1.0"
$legacyTarget = Join-Path $extensionsRoot "helix-local.codex-personal-0.1.0"

New-Item -ItemType Directory -Path $extensionsRoot -Force | Out-Null

if (Test-Path $legacyTarget) {
    Remove-Item $legacyTarget -Recurse -Force
}

if (Test-Path $target) {
    Remove-Item $target -Recurse -Force
}

Copy-Item $source $target -Recurse -Force

Write-Host "Installed Helix AI Companion to $target" -ForegroundColor Green
Write-Host "Reload VS Code to activate the extension." -ForegroundColor Cyan
