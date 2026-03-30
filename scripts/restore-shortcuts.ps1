$ErrorActionPreference = "Stop"

# restore-shortcuts.ps1 rewrites the desktop icons with explicit local paths so
# Nexus Retro and Helix AI appear on the user's desktop with reliable targets.

$workspaceRoot = "C:\Users\leogr\Downloads\Helix Desktop"
$shell = New-Object -ComObject WScript.Shell

$entries = @(
    @{
        Shortcut = "C:\Users\leogr\Desktop\Nexus Retro.lnk"
        Target = Join-Path $workspaceRoot "dist-electron\win-unpacked\Nexus Retro.exe"
        WorkDir = Join-Path $workspaceRoot "dist-electron\win-unpacked"
        Icon = (Join-Path $workspaceRoot "dist-electron\win-unpacked\Nexus Retro.exe") + ",0"
        Description = "Launch Nexus Retro"
    },
    @{
        Shortcut = "C:\Users\leogr\OneDrive\Desktop\Nexus Retro.lnk"
        Target = Join-Path $workspaceRoot "dist-electron\win-unpacked\Nexus Retro.exe"
        WorkDir = Join-Path $workspaceRoot "dist-electron\win-unpacked"
        Icon = (Join-Path $workspaceRoot "dist-electron\win-unpacked\Nexus Retro.exe") + ",0"
        Description = "Launch Nexus Retro"
    },
    @{
        Shortcut = "C:\Users\leogr\Desktop\Helix AI.lnk"
        Target = Join-Path $workspaceRoot "Helix AI.exe"
        WorkDir = $workspaceRoot
        Icon = (Join-Path $workspaceRoot "Helix AI.exe") + ",0"
        Description = "Launch Helix AI"
    },
    @{
        Shortcut = "C:\Users\leogr\OneDrive\Desktop\Helix AI.lnk"
        Target = Join-Path $workspaceRoot "Helix AI.exe"
        WorkDir = $workspaceRoot
        Icon = (Join-Path $workspaceRoot "Helix AI.exe") + ",0"
        Description = "Launch Helix AI"
    }
)

foreach ($entry in $entries) {
    $shortcut = $shell.CreateShortcut($entry.Shortcut)
    $shortcut.TargetPath = $entry.Target
    $shortcut.Arguments = ""
    $shortcut.WorkingDirectory = $entry.WorkDir
    $shortcut.IconLocation = $entry.Icon
    $shortcut.Description = $entry.Description
    $shortcut.Save()

    Write-Host "Updated $($entry.Shortcut) -> $($entry.Target)" -ForegroundColor Green
}
