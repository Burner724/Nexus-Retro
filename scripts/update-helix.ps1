$ErrorActionPreference = "Stop"

$invocationRoot = (Get-Location).Path
$root = if (Test-Path (Join-Path $invocationRoot "helix.config.json")) {
    $invocationRoot
} else {
    (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
}
$configPath = Join-Path $root "helix.config.json"
$brandName = "Helix AI"
$launcherScript = Join-Path $root "scripts\launch-helix-ai.ps1"
$workspaceElectron = Join-Path $root "node_modules\electron\dist\electron.exe"
$workspaceUiEntry = Join-Path $root "dist\ui\index.html"
$powershellPath = Join-Path $env:WINDIR "System32\WindowsPowerShell\v1.0\powershell.exe"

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

if (-not (Test-Path $configPath)) {
    throw "Missing helix.config.json at $configPath"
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

if ($env:HELIX_REMOTE_OLLAMA_HOST) {
    $env:OLLAMA_HOST = $env:HELIX_REMOTE_OLLAMA_HOST
    Write-Host "Updating Helix AI models on remote inference host $env:HELIX_REMOTE_OLLAMA_HOST" -ForegroundColor Cyan
} else {
    Write-Host "Updating Helix AI models on local Ollama host" -ForegroundColor Cyan
}

foreach ($model in $models) {
    Write-Host "Pulling $model" -ForegroundColor Yellow
    & ollama pull $model
}

$gitPath = Join-Path $root ".git"
if (Test-Path $gitPath) {
    Write-Host "Git repo detected. Pulling latest code..." -ForegroundColor Cyan
    git -C $root pull --ff-only
} else {
    Write-Host "No git repo detected. Skipping code pull." -ForegroundColor DarkYellow
}

Write-Host "Building Helix AI Electron app..." -ForegroundColor Cyan
npm.cmd run pack:win

$deployScript = Join-Path $root "scripts\deploy-desktop.ps1"
if (Test-Path $deployScript) {
    Write-Host "Refreshing Desktop app and shortcut..." -ForegroundColor Cyan
    try {
        & $deployScript

        $workspaceUserHome = Get-WorkspaceUserHome -Root $root
        $canonicalDesktop = Join-Path $workspaceUserHome "Desktop"
        $desktopCandidates = @(
            $canonicalDesktop,
            (Join-Path $workspaceUserHome "OneDrive\\Desktop"),
            [Environment]::GetFolderPath("Desktop"),
            (Join-Path $env:USERPROFILE "Desktop"),
            ($(if ($env:OneDrive) { Join-Path $env:OneDrive "Desktop" })),
            (Join-Path $env:USERPROFILE "OneDrive\\Desktop")
        ) | Where-Object { $_ } | Select-Object -Unique

        $shell = New-Object -ComObject WScript.Shell
        $validatedShortcut = $null

        foreach ($desktopPath in $desktopCandidates) {
            $shortcutPath = Join-Path $desktopPath "$brandName.lnk"
            if (-not (Test-Path $shortcutPath)) {
                continue
            }

            $shortcut = $shell.CreateShortcut($shortcutPath)
            if (-not (Test-Path $shortcut.TargetPath)) {
                throw "Desktop shortcut target is missing: $($shortcut.TargetPath)"
            }

            $resolvedShortcutTarget = (Resolve-Path $shortcut.TargetPath).Path
            $expectedWorkspaceShortcut = (Test-Path $workspaceElectron) -and (Test-Path $workspaceUiEntry)

            if ($expectedWorkspaceShortcut) {
                if ($resolvedShortcutTarget -ne (Resolve-Path $workspaceElectron).Path) {
                    throw "Desktop shortcut points to $($shortcut.TargetPath) instead of $workspaceElectron"
                }

                if ($shortcut.Arguments -ne ".") {
                    throw "Desktop shortcut arguments are '$($shortcut.Arguments)' instead of '.'"
                }
            } else {
                if ($resolvedShortcutTarget -ne (Resolve-Path $powershellPath).Path) {
                    throw "Desktop shortcut points to $($shortcut.TargetPath) instead of $powershellPath"
                }

                if ($shortcut.Arguments -notmatch [regex]::Escape($launcherScript)) {
                    throw "Desktop shortcut arguments do not reference $launcherScript"
                }
            }

            Write-Host "Desktop shortcut now targets the fast workspace runtime." -ForegroundColor Green
            $validatedShortcut = $shortcutPath
            break
        }

        if (-not $validatedShortcut) {
            throw "Desktop shortcut not found in any resolved Desktop location."
        }
    } catch {
        Write-Host "Desktop refresh skipped: $($_.Exception.Message)" -ForegroundColor DarkYellow
    }
}

Write-Host "Helix AI update complete." -ForegroundColor Green
