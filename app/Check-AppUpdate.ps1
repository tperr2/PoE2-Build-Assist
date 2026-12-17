# Stable-channel updater for the owner's public GitHub repository.
$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
$repo = 'tperr2/PoE2-Build-Assist'
$zipPath = $null
$hashPath = $null
try {
    [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
    $installedText = (Get-Content -LiteralPath (Join-Path $root 'APP-VERSION.txt') -Raw).Trim()
    if ($installedText -notmatch '^\d+\.\d+\.\d+$') { throw 'Invalid installed version marker.' }
    $installed = [version]$installedText
    $headers = @{ 'User-Agent' = 'PoE2-Build-Assist-Updater'; 'Accept' = 'application/vnd.github+json' }
    $release = Invoke-RestMethod -Uri "https://api.github.com/repos/$repo/releases/latest" -Headers $headers -TimeoutSec 8
    if ($release.draft -or $release.prerelease -or $release.tag_name -notmatch '^v\d+\.\d+\.\d+$') { throw 'No supported stable release.' }
    $remoteText = $release.tag_name.Substring(1)
    if ([version]$remoteText -le $installed) { Write-Host "Build Assist $installedText is up to date."; exit 0 }
    $name = "PoE2-Build-Assist-v$remoteText.zip"
    $hashName = "$name.sha256"
    $asset = @($release.assets | Where-Object { $_.name -ceq $name })
    $checksum = @($release.assets | Where-Object { $_.name -ceq $hashName })
    if ($asset.Count -ne 1 -or $checksum.Count -ne 1 -or $asset[0].size -le 0 -or $asset[0].size -gt 50MB -or $checksum[0].size -gt 1024) { throw 'Release is missing the expected ZIP or checksum, or has an invalid size.' }
    $base = "https://github.com/$repo/releases/download/$($release.tag_name)"
    if ($asset[0].browser_download_url -cne "$base/$name" -or $checksum[0].browser_download_url -cne "$base/$hashName") { throw 'Release asset URL does not match the configured repository.' }
    Write-Host "Build Assist update available: $installedText -> $remoteText" -ForegroundColor Cyan
    Write-Host "Release notes: https://github.com/$repo/releases/tag/$($release.tag_name)"
    if ((Read-Host 'Close any open Build Assist tabs. Download and install? Type YES to continue') -cne 'YES') { exit 0 }
    # Windows PowerShell 5.1 can return byte[] for application/octet-stream.
    # Download to a file and decode explicitly, independent of HTTP content type.
    $hashPath = Join-Path ([IO.Path]::GetTempPath()) ("BuildAssist-" + [guid]::NewGuid().ToString('N') + '.sha256')
    Invoke-WebRequest -UseBasicParsing -Uri "$base/$hashName" -Headers $headers -OutFile $hashPath -TimeoutSec 15
    if ((Get-Item -LiteralPath $hashPath).Length -ne $checksum[0].size) { throw 'Checksum download size mismatch.' }
    if ($checksum[0].digest -and $checksum[0].digest -ne ("sha256:" + (Get-FileHash -LiteralPath $hashPath -Algorithm SHA256).Hash)) { throw 'Checksum asset digest mismatch.' }
    $expected = [IO.File]::ReadAllText($hashPath, [Text.Encoding]::ASCII).Trim()
    if ($expected -notmatch '^[a-fA-F0-9]{64}$') { throw 'Invalid SHA-256 checksum file.' }
    if ($asset[0].digest -and $asset[0].digest -ne "sha256:$expected") { throw 'GitHub asset digest disagrees with the release checksum.' }
    $zipPath = Join-Path ([IO.Path]::GetTempPath()) ("BuildAssist-" + [guid]::NewGuid().ToString('N') + '.zip')
    Invoke-WebRequest -UseBasicParsing -Uri "$base/$name" -Headers $headers -OutFile $zipPath -TimeoutSec 90
    if ((Get-Item -LiteralPath $zipPath).Length -ne $asset[0].size -or (Get-FileHash -LiteralPath $zipPath -Algorithm SHA256).Hash -ne $expected) { throw 'Downloaded package failed integrity verification.' }
    & powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File (Join-Path $root 'Update-BuildAssist.ps1') -Package $zipPath -ExpectedVersion $remoteText -ExpectedSha256 $expected -ReleaseApproved
    if ($LASTEXITCODE -ne 0) { throw 'Installation failed; review the updater output before retrying.' }
    Write-Host 'Update installed. Opening the updated application.' -ForegroundColor Green
} catch {
    Write-Host ('Update check skipped or failed: ' + $_.Exception.Message) -ForegroundColor Yellow
    Write-Host 'The local application can still be launched. If installation failed, inspect the backup or use Rollback.cmd.'
    exit 1
} finally {
    if ($hashPath -and (Test-Path -LiteralPath $hashPath)) { Remove-Item -LiteralPath $hashPath -Force }
    if ($zipPath -and (Test-Path -LiteralPath $zipPath)) { Remove-Item -LiteralPath $zipPath -Force }
}
