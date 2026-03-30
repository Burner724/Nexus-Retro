$ErrorActionPreference = "Stop"

# deploy-desktop.ps1 refreshes the user's desktop shortcuts so Nexus Retro opens
# as a normal Windows app instead of routing through a visible terminal wrapper.

$invocationRoot = (Get-Location).Path
$root = if (Test-Path (Join-Path $invocationRoot "package.json")) {
    $invocationRoot
} else {
    (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
}

$brandName = "Nexus Retro"
$iconPath = Join-Path $root "launcher\assets\helix-brand.ico"
$distElectronRoot = Join-Path $root "dist-electron"
$unpackedExe = Join-Path $root "dist-electron\win-unpacked\Nexus Retro.exe"
$portableSource = Get-ChildItem $distElectronRoot -Filter "$brandName *.exe" -File -ErrorAction SilentlyContinue |
    Sort-Object LastWriteTime -Descending |
    Select-Object -First 1

function Get-WorkspaceUserHome {
    param(
        [string]$Root
    )

    $resolvedRoot = (Resolve-Path $Root).Path
    $match = [regex]::Match($resolvedRoot, '^[A-Za-z]:\\Users\\[^\\]+')

    if ($match.Success) {
        return $match.Value
    }

    return $env:USERPROFILE
}

function Get-DesktopTargets {
    param(
        [string]$UserHome
    )

    $candidates = @(
        ($(if ($UserHome) { Join-Path $UserHome "Desktop" })),
        ($(if ($UserHome) { Join-Path $UserHome "OneDrive\\Desktop" })),
        [Environment]::GetFolderPath("Desktop"),
        (Join-Path $env:USERPROFILE "Desktop"),
        ($(if ($env:OneDrive) { Join-Path $env:OneDrive "Desktop" })),
        (Join-Path $env:USERPROFILE "OneDrive\\Desktop")
    ) | Where-Object { $_ }

    $seen = New-Object System.Collections.Generic.HashSet[string] ([System.StringComparer]::OrdinalIgnoreCase)
    $result = @()

    foreach ($path in $candidates) {
        if (-not (Test-Path $path)) {
            continue
        }

        $resolved = (Resolve-Path $path).Path
        if ($seen.Add($resolved)) {
            $result += $resolved
        }
    }

    return $result
}

function Remove-StaleArtifacts {
    param(
        [string]$DesktopPath
    )

    $staleNames = @(
        "Helix Retro.cmd",
        "Helix Retro.lnk"
    )

    foreach ($name in $staleNames) {
        $candidate = Join-Path $DesktopPath $name
        if (Test-Path $candidate) {
            Remove-Item $candidate -Force
            Write-Host "Removed stale desktop artifact $candidate" -ForegroundColor DarkYellow
        }
    }
}

if (-not (Test-Path $unpackedExe) -and -not $portableSource) {
    throw "No packaged Nexus Retro executable was found. Run 'npm run package' first."
}

$shortcutTargetPath = if (Test-Path $unpackedExe) { $unpackedExe } else { $portableSource.FullName }
$shortcutWorkingDirectory = Split-Path $shortcutTargetPath -Parent
$shortcutIcon = if (Test-Path $iconPath) { "$iconPath,0" } else { "$shortcutTargetPath,0" }

$workspaceUserHome = Get-WorkspaceUserHome -Root $root
$desktopTargets = Get-DesktopTargets -UserHome $workspaceUserHome
if (-not $desktopTargets.Count) {
    throw "No Desktop folders could be resolved."
}

$shell = New-Object -ComObject WScript.Shell

foreach ($desktopPath in $desktopTargets) {
    Remove-StaleArtifacts -DesktopPath $desktopPath

    $shortcutNames = @("$brandName.lnk")

    foreach ($shortcutName in $shortcutNames) {
        $shortcutPath = Join-Path $desktopPath $shortcutName
        $shortcut = $shell.CreateShortcut($shortcutPath)
        $shortcut.TargetPath = $shortcutTargetPath
        $shortcut.Arguments = ""
        $shortcut.WorkingDirectory = $shortcutWorkingDirectory
        $shortcut.IconLocation = $shortcutIcon
        $shortcut.Description = "Launch $brandName"
        $shortcut.Save()

        Write-Host "Desktop shortcut refreshed at $shortcutPath -> $shortcutTargetPath" -ForegroundColor Green
    }
}
