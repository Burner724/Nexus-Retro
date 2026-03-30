$ErrorActionPreference = "Stop"

$hostName = $env:HELIX_VPS_HOST
$port = $env:HELIX_VPS_PORT
$user = $env:HELIX_VPS_USER
$keyPath = $env:HELIX_VPS_KEY_PATH
$localPort = $env:HELIX_TUNNEL_PORT
$remotePort = $env:HELIX_VPS_OLLAMA_PORT

if (-not $hostName -or -not $user -or -not $keyPath) {
    throw "Set HELIX_VPS_HOST, HELIX_VPS_USER, and HELIX_VPS_KEY_PATH before starting the tunnel."
}

if (-not $port) {
    $port = "2222"
}

if (-not $localPort) {
    $localPort = "11435"
}

if (-not $remotePort) {
    $remotePort = "11434"
}

if ($keyPath.StartsWith("~")) {
    $keyPath = Join-Path $HOME $keyPath.Substring(2)
}

if (-not (Test-Path $keyPath)) {
    throw "SSH key not found at $keyPath"
}

$existing = Get-NetTCPConnection -LocalPort $localPort -State Listen -ErrorAction SilentlyContinue
if ($existing) {
    throw "Local port $localPort is already in use. Stop the existing tunnel or set HELIX_TUNNEL_PORT to another port."
}

$env:HELIX_REMOTE_OLLAMA_HOST = "http://127.0.0.1:$localPort"

Write-Host "Opening encrypted SSH tunnel 127.0.0.1:$localPort -> VPS Ollama 127.0.0.1:$remotePort" -ForegroundColor Cyan
Write-Host "HELIX_REMOTE_OLLAMA_HOST=$env:HELIX_REMOTE_OLLAMA_HOST" -ForegroundColor Yellow
Write-Host "Keep this window open while Helix uses VPS inference." -ForegroundColor DarkYellow

ssh -N `
    -L "127.0.0.1:$localPort:127.0.0.1:$remotePort" `
    -o ExitOnForwardFailure=yes `
    -o ServerAliveInterval=30 `
    -o ServerAliveCountMax=3 `
    -o StrictHostKeyChecking=no `
    -p $port `
    -i $keyPath `
    "$user@$hostName"
