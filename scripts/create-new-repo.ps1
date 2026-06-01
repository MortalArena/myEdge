# Creates a clean copy for a NEW GitHub repo (no old .git history)
param(
  [string]$Target = "D:\New folder\New Folder\New folder\mortal-trust-terminal",
  [string]$GithubRepo = "MortalArena/mortal-trust-terminal"
)

$Source = Split-Path -Parent $PSScriptRoot

Write-Host "Copying from $Source to $Target ..."
if (Test-Path $Target) { Remove-Item -LiteralPath $Target -Recurse -Force }
robocopy $Source $Target /E /XD node_modules .next .git /XF *.log db-backup*.json | Out-Null

Push-Location $Target
powershell -ExecutionPolicy Bypass -File scripts\move-legacy-root.ps1
git init
git add -A
git commit -m "Initial commit: Niche Trust Terminal (rescued platform)"

Write-Host ""
Write-Host "Next steps:"
Write-Host "  1. Create empty repo on GitHub: https://github.com/new  -> $GithubRepo"
Write-Host "  2. git remote add origin https://github.com/$GithubRepo.git"
Write-Host "  3. git branch -M main"
Write-Host "  4. git push -u origin main"
Pop-Location
