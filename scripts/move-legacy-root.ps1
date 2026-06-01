# Run once from repo root: powershell -ExecutionPolicy Bypass -File scripts/move-legacy-root.ps1
$root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$archive = Join-Path $root 'scripts\archive'
New-Item -ItemType Directory -Path $archive -Force | Out-Null

$files = @(
  'calc-v2-scores.js','quick-sync.js','fast-sync.js','populate-traders.js','smart-sync.js',
  'practical-scan.js','ultra-scan.js','light-scan.js','mass-discover.js','full-sync-runner.js',
  'restore-db.js','export-db.js','export-full-db.js','backfill-v2.js','sync-real.js','sync-full.js',
  'sync-final.js','sync-daemon.js','status.js','seed-data.js','quick-check.js','live-sync.js',
  'check-data.js','audit-experts.js','audit.js'
)

foreach ($f in $files) {
  $src = Join-Path $root $f
  if (Test-Path -LiteralPath $src) {
    Move-Item -LiteralPath $src -Destination (Join-Path $archive $f) -Force
    Write-Host "Moved $f"
  }
}

Get-ChildItem -LiteralPath $root -Filter '*.log' -File | Remove-Item -Force
if (Test-Path -LiteralPath (Join-Path $root 'sync-log.txt')) {
  Remove-Item -LiteralPath (Join-Path $root 'sync-log.txt') -Force
}

Write-Host 'Done. Use: pnpm worker'
