# Local, user-selected ZIP update. No network execution. Close Build Assist first.
param([string]$Package, [switch]$Rollback, [string]$ExpectedVersion, [string]$ExpectedSha256, [switch]$ReleaseApproved)
$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
$backupRoot = Join-Path $root 'update-backups'
# Deliberate allowlist: data, saves, browser cache and Workspace.html are untouched.
$allowed = @('Build Assist.html','ui.html','engine.js','legacy.js','test.js','Launch.cmd','Repair.cmd','Start-BuildAssist.ps1','README.md','PATCH-REVIEW.md','VALIDATION.txt','APP-VERSION.txt','Check-AppUpdate.ps1','Check-AppUpdate.cmd','Update.cmd','Update-BuildAssist.ps1','Rollback.cmd','Check-GameData.cmd','Check-GameData.ps1')
function Confirm-Action([string]$message) {
  if ((Read-Host "$message Type YES to continue") -cne 'YES') { throw 'Cancelled; no files changed.' }
}
function Restore-Backup([string]$path) {
  foreach ($name in $allowed) {
    $source = Join-Path $path $name
    if (-not (Test-Path -LiteralPath $source -PathType Leaf)) { throw "Incomplete backup: $name" }
  }
  foreach ($name in $allowed) { Copy-Item -LiteralPath (Join-Path $path $name) -Destination (Join-Path $root $name) -Force }
}
$stage = $null
try {
  foreach ($name in $allowed) { if (-not (Test-Path -LiteralPath (Join-Path $root $name) -PathType Leaf)) { throw "Not a complete Build Assist installation: $name" } }
  if ($Rollback) {
    $backup = Get-ChildItem -LiteralPath $backupRoot -Directory | Where-Object { (Test-Path -LiteralPath (Join-Path $_.FullName 'COMPLETE')) -and (Test-Path -LiteralPath (Join-Path $_.FullName 'APP-VERSION.txt')) } | Sort-Object Name -Descending | Select-Object -First 1
    if (-not $backup) { throw 'No complete backup found.' }
    Confirm-Action "Restore $($backup.Name)? Close Build Assist before proceeding."
    Restore-Backup $backup.FullName
    Write-Host 'Rollback complete. Run Launch.cmd again.'
    exit 0
  }
  if (-not $Package) {
    Add-Type -AssemblyName System.Windows.Forms
    $dialog = New-Object System.Windows.Forms.OpenFileDialog
    $dialog.Filter = 'Build Assist ZIP (*.zip)|*.zip'
    $dialog.Title = 'Select a trusted Build Assist update ZIP'
    if ($dialog.ShowDialog() -ne [System.Windows.Forms.DialogResult]::OK) { exit 0 }
    $Package = $dialog.FileName
  }
  $zipPath = (Resolve-Path -LiteralPath $Package).Path
  if ($ReleaseApproved -and ($ExpectedVersion -notmatch '^\d+\.\d+\.\d+$' -or $ExpectedSha256 -notmatch '^[a-fA-F0-9]{64}$')) { throw 'Missing verified release metadata.' }
  if ($ExpectedSha256 -and (Get-FileHash -LiteralPath $zipPath -Algorithm SHA256).Hash -ne $ExpectedSha256) { throw 'Package hash mismatch.' }
  Add-Type -AssemblyName System.IO.Compression.FileSystem
  $stage = Join-Path ([IO.Path]::GetTempPath()) ('BuildAssist-' + [guid]::NewGuid().ToString('N'))
  New-Item -ItemType Directory -Path $stage | Out-Null
  $zip = [IO.Compression.ZipFile]::OpenRead($zipPath)
  try {
    foreach ($name in $allowed) {
      $matches = @($zip.Entries | Where-Object { $_.FullName -ceq $name })
      if ($matches.Count -ne 1 -or $matches[0].Length -gt 20MB -or $matches[0].Length -le 0) { throw "Missing, duplicate, empty or oversized package member: $name" }
      [IO.Compression.ZipFileExtensions]::ExtractToFile($matches[0], (Join-Path $stage $name))
    }
  } finally { $zip.Dispose() }
  $html = [IO.File]::ReadAllText((Join-Path $stage 'Build Assist.html'))
  if (-not $html.Contains('id="bundledTree"') -or -not $html.Contains('Build Assist')) { throw 'Invalid application template.' }
  $packageVersion = (Get-Content -LiteralPath (Join-Path $stage 'APP-VERSION.txt') -Raw).Trim()
  if ($packageVersion -notmatch '^\d+\.\d+\.\d+$') { throw 'Invalid package version marker.' }
  if ($ExpectedVersion -and $packageVersion -cne $ExpectedVersion) { throw 'Release version does not match package.' }
  if (-not $ReleaseApproved) { Confirm-Action "Install trusted package $zipPath into $root? Close Build Assist first." }
  $backup = Join-Path $backupRoot ((Get-Date -Format 'yyyyMMdd-HHmmss-fff') + '-' + [guid]::NewGuid().ToString('N').Substring(0,8))
  New-Item -ItemType Directory -Path $backup -Force | Out-Null
  foreach ($name in $allowed) { Copy-Item -LiteralPath (Join-Path $root $name) -Destination (Join-Path $backup $name) }
  foreach ($name in $allowed) { if ((Get-FileHash -LiteralPath (Join-Path $root $name)).Hash -ne (Get-FileHash -LiteralPath (Join-Path $backup $name)).Hash) { throw "Backup verification failed: $name" } }
  New-Item -ItemType File -Path (Join-Path $backup 'COMPLETE') | Out-Null
  try {
    foreach ($name in $allowed) { Copy-Item -LiteralPath (Join-Path $stage $name) -Destination (Join-Path $root $name) -Force }
    foreach ($name in $allowed) { if ((Get-FileHash -LiteralPath (Join-Path $root $name)).Hash -ne (Get-FileHash -LiteralPath (Join-Path $stage $name)).Hash) { throw "Update verification failed: $name" } }
  } catch { Restore-Backup $backup; throw }
  Write-Host "Update complete. Backup: $backup. Run Launch.cmd."
} catch { Write-Host $_.Exception.Message -ForegroundColor Red; exit 1 }
finally { if ($stage -and (Test-Path -LiteralPath $stage)) { Remove-Item -LiteralPath $stage -Recurse -Force } }
