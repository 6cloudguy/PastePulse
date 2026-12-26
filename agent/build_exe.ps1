# Builds a standalone single-file PastePulseAgent.exe using PyInstaller.
# Usage: .\build_exe.ps1

$ErrorActionPreference = "Stop"

Write-Host "Checking PyInstaller..." -ForegroundColor Cyan
python -c "import importlib.util, sys; sys.exit(0 if importlib.util.find_spec('PyInstaller') else 1)"
if ($LASTEXITCODE -ne 0) {
    Write-Host "Installing PyInstaller..." -ForegroundColor Yellow
    python -m pip install pyinstaller
    if ($LASTEXITCODE -ne 0) { throw "Failed to install PyInstaller" }
}

Write-Host "Building agent\dist\PastePulseAgent.exe..." -ForegroundColor Cyan
python -m PyInstaller `
    --onefile `
    --name PastePulseAgent `
    --console `
    --distpath "$PSScriptRoot\dist" `
    --workpath "$PSScriptRoot\build" `
    --specpath "$PSScriptRoot" `
    "$PSScriptRoot\pastepulse_agent.py"

if ($LASTEXITCODE -ne 0) { throw "PyInstaller build failed" }

Write-Host "`nDone! Standalone binary written to: $PSScriptRoot\dist\PastePulseAgent.exe" -ForegroundColor Green
Write-Host "Tip: Attach PastePulseAgent.exe to a GitHub Release so users can download it directly." -ForegroundColor Gray
