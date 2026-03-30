@echo off
setlocal

rem Clears Electron's Node-mode flag before launching the local desktop build.
set "ELECTRON_RUN_AS_NODE="

set "ROOT=%~dp0.."
set "UNPACKED=%ROOT%\dist-electron\win-unpacked\Nexus Retro.exe"
set "PORTABLE=%ROOT%\dist-electron\Nexus Retro 0.1.0.exe"

if exist "%UNPACKED%" (
  start "" "%UNPACKED%"
  exit /b 0
)

if exist "%PORTABLE%" (
  start "" "%PORTABLE%"
  exit /b 0
)

echo Nexus Retro has not been packaged yet.
echo Run "npm run package" or "npm run package:win" first.
exit /b 1
