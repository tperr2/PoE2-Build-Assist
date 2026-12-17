# Informational release check only; never install unverified tree data.
$ErrorActionPreference = 'Stop'
try {
  [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
  $release = Invoke-RestMethod -Uri 'https://api.github.com/repos/grindinggear/poe2-skilltree-export/releases/latest' -Headers @{'User-Agent'='PoE2-Build-Assist';'Accept'='application/vnd.github+json'} -TimeoutSec 20
  Write-Host "Official latest release: $($release.tag_name) ($($release.published_at))"
  Write-Host 'Build Assist v1.2 pinned tree: 1.0.0 / 73854d1; rules reviewed: 1.0.0c.'
  if ($release.tag_name -ne '1.0.0') { Write-Host 'New tree release detected. Do not overwrite the pinned cache until schema and topology are validated.' -ForegroundColor Yellow }
  else { Write-Host 'No newer release tag detected. This does not guarantee current live topology.' }
  Write-Host $release.html_url
} catch { Write-Host "Release check unavailable: $($_.Exception.Message)" -ForegroundColor Yellow; exit 1 }
