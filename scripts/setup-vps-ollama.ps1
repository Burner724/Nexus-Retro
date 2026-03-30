$ErrorActionPreference = "Stop"

$root = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$configPath = Join-Path $root "helix.config.json"

if (-not (Test-Path $configPath)) {
    throw "Missing helix.config.json at $configPath"
}

$hostName = $env:HELIX_VPS_HOST
$port = $env:HELIX_VPS_PORT
$user = $env:HELIX_VPS_USER
$keyPath = $env:HELIX_VPS_KEY_PATH

if (-not $hostName -or -not $user -or -not $keyPath) {
    throw "Set HELIX_VPS_HOST, HELIX_VPS_USER, and HELIX_VPS_KEY_PATH before running VPS setup."
}

if (-not $port) {
    $port = "2222"
}

$config = Get-Content $configPath -Raw | ConvertFrom-Json
$models = @()

foreach ($brainProperty in $config.brains.PSObject.Properties) {
    $brain = $brainProperty.Value
    if ($brain.model -and -not ($models -contains $brain.model)) {
        $models += $brain.model
    }
}

if ($config.vision -and $config.vision.model -and -not ($models -contains $config.vision.model)) {
    $models += $config.vision.model
}

$modelLines = ($models | ForEach-Object { "ollama pull $_" }) -join "`n"
$remoteScript = @"
set -e
if ! command -v curl >/dev/null 2>&1; then
  apt-get update
  apt-get install -y curl
fi
if ! command -v ollama >/dev/null 2>&1; then
  curl -fsSL https://ollama.com/install.sh | sh
fi
if command -v systemctl >/dev/null 2>&1; then
  mkdir -p /etc/systemd/system/ollama.service.d
  cat >/etc/systemd/system/ollama.service.d/helix.conf <<'EOF'
[Service]
Environment="OLLAMA_HOST=127.0.0.1:11434"
EOF
  systemctl daemon-reload || true
  systemctl enable ollama || true
  systemctl restart ollama || true
fi
if ! pgrep -x ollama >/dev/null 2>&1; then
  nohup env OLLAMA_HOST=127.0.0.1:11434 ollama serve >/tmp/ollama.log 2>&1 &
  sleep 5
fi
$modelLines
"@

Write-Host "Provisioning Ollama on $user@$hostName and pulling Helix models..." -ForegroundColor Cyan
$remoteScript | ssh -o StrictHostKeyChecking=no -p $port -i $keyPath "$user@$hostName" "bash -s"
Write-Host "VPS Ollama setup complete." -ForegroundColor Green
