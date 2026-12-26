# Builds a standalone single-file PastePulseAgent.exe using PyInstaller.
# Usage: .\build_exe.ps1

$ErrorActionPreference = "Stop"

Write-Host "Checking PyInstaller..." -ForegroundColor Cyan
if (-not (python -m PyInstaller --version 2>$null)) {
    Write-Host "Installing PyInstaller..." -ForegroundColor Yellow
    python -m pip install pyinstaller
}

Write-Host "Building dist\PastePulseAgent.exe..." -ForegroundColor Cyan
python -m PyInstaller `
    --onefile `
    --name PastePulseAgent `
    --console `
    "$PSScriptRoot\pastepulse_agent.py"

Write-Host "`nDone! Standalone binary written to: $PSScriptRoot\dist\PastePulseAgent.exe" -ForegroundColor Green
Write-Host "Tip: Code-sign before distributing publicly to avoid Windows SmartScreen warnings." -ForegroundColor Gray
