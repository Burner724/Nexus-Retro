$ErrorActionPreference = "Stop"

$root = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$project = Join-Path $root "launcher\HelixLauncher.csproj"
$outputDir = Join-Path $root "dist\launcher"
$finalExe = Join-Path $root "Helix AI.exe"
$brandAssetScript = Join-Path $root "scripts\generate-brand-assets.ps1"
$dotnetHome = Join-Path $root "dist\dotnet-home"
$nugetPackages = Join-Path $root "dist\nuget-packages"
$nugetCache = Join-Path $root "dist\nuget-cache"
$nugetConfig = Join-Path $root "NuGet.Config"
$appDataRoot = Join-Path $root "dist\appdata"
$roamingData = Join-Path $appDataRoot "Roaming"
$localData = Join-Path $appDataRoot "Local"
$roamingNuGet = Join-Path $roamingData "NuGet"

if (-not (Test-Path $project)) {
    throw "Missing launcher project at $project"
}

if (-not (Test-Path $nugetConfig)) {
    throw "Missing NuGet.Config at $nugetConfig"
}

if (-not (Test-Path $brandAssetScript)) {
    throw "Missing brand asset generator at $brandAssetScript"
}

& $brandAssetScript

if (-not (Test-Path $outputDir)) {
    New-Item -ItemType Directory -Path $outputDir | Out-Null
}

if (-not (Test-Path $dotnetHome)) {
    New-Item -ItemType Directory -Path $dotnetHome | Out-Null
}

if (-not (Test-Path $nugetPackages)) {
    New-Item -ItemType Directory -Path $nugetPackages | Out-Null
}

if (-not (Test-Path $nugetCache)) {
    New-Item -ItemType Directory -Path $nugetCache | Out-Null
}

if (-not (Test-Path $roamingNuGet)) {
    New-Item -ItemType Directory -Path $roamingNuGet -Force | Out-Null
}

if (-not (Test-Path $localData)) {
    New-Item -ItemType Directory -Path $localData -Force | Out-Null
}

Copy-Item $nugetConfig (Join-Path $roamingNuGet "NuGet.Config") -Force

$env:DOTNET_CLI_HOME = $dotnetHome
$env:DOTNET_SKIP_FIRST_TIME_EXPERIENCE = "1"
$env:DOTNET_CLI_TELEMETRY_OPTOUT = "1"
$env:DOTNET_ADD_GLOBAL_TOOLS_TO_PATH = "0"
$env:DOTNET_GENERATE_ASPNET_CERTIFICATE = "false"
$env:NUGET_PACKAGES = $nugetPackages
$env:NUGET_HTTP_CACHE_PATH = $nugetCache
$env:APPDATA = $roamingData
$env:LOCALAPPDATA = $localData

dotnet build $project -c Release --configfile $nugetConfig -p:RestoreIgnoreFailedSources=true -p:UseAppHost=true -o $outputDir
if ($LASTEXITCODE -ne 0) {
    throw "dotnet build failed with exit code $LASTEXITCODE"
}

$builtExe = Join-Path $outputDir "HelixLauncher.exe"
if (-not (Test-Path $builtExe)) {
    throw "Launcher build succeeded but HelixLauncher.exe was not found."
}

Copy-Item $builtExe $finalExe -Force
Copy-Item (Join-Path $outputDir "HelixLauncher.dll") (Join-Path $root "HelixLauncher.dll") -Force
Copy-Item (Join-Path $outputDir "HelixLauncher.deps.json") (Join-Path $root "HelixLauncher.deps.json") -Force
Copy-Item (Join-Path $outputDir "HelixLauncher.runtimeconfig.json") (Join-Path $root "HelixLauncher.runtimeconfig.json") -Force
foreach ($dll in Get-ChildItem $outputDir -Filter *.dll -File) {
    Copy-Item $dll.FullName (Join-Path $root $dll.Name) -Force
}

Write-Host "Built launcher: $finalExe" -ForegroundColor Green
