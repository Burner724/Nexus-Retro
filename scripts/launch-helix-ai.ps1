$ErrorActionPreference = "Stop"

$invocationRoot = (Get-Location).Path
$root = if (Test-Path (Join-Path $invocationRoot "helix.config.json")) {
    $invocationRoot
} else {
    (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
}
$electronExe = Join-Path $root "node_modules\electron\dist\electron.exe"
$uiEntry = Join-Path $root "dist\ui\index.html"
$portableSource = Get-ChildItem (Join-Path $root "dist-electron") -Filter "Helix AI *.exe" -File -ErrorAction SilentlyContinue |
    Sort-Object LastWriteTime -Descending |
    Select-Object -First 1

function Show-LaunchError {
    param(
        [string]$Message
    )

    try {
        Add-Type -AssemblyName PresentationFramework -ErrorAction Stop
        [System.Windows.MessageBox]::Show(
            $Message,
            "Helix AI",
            [System.Windows.MessageBoxButton]::OK,
            [System.Windows.MessageBoxImage]::Error
        ) | Out-Null
    } catch {
        Write-Error $Message
    }
}

Set-Location $root
$env:ELECTRON_RUN_AS_NODE = $null
$env:HELIX_RENDERER_URL = $null

if ((Test-Path $electronExe) -and (Test-Path $uiEntry)) {
    Start-Process -FilePath $electronExe -ArgumentList "." -WorkingDirectory $root | Out-Null
    exit 0
}

if ($portableSource) {
    Start-Process -FilePath $portableSource.FullName -WorkingDirectory $portableSource.DirectoryName | Out-Null
    exit 0
}

Show-LaunchError "Helix AI could not find the workspace Electron runtime or a fallback portable build. Run npm install plus npm run build:ui, or rebuild the fallback package with npm run pack:win."
exit 1
