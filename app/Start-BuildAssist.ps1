# First-run bootstrap: official immutable GGG release, no manual JSON import.
param([switch]$Repair)
$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
$dir = Join-Path $root 'data'
$cache = Join-Path $dir 'poe2-1.0.0.json'
$manifest = Join-Path $dir 'manifest.json'
$template = Join-Path $root 'Build Assist.html'
$workspace = Join-Path $root 'Workspace.html'
$log = Join-Path $root 'setup.log'
$pin = '73854d1d3484e99dac5a4f82f3b6e0ab9ee45c18'
$utf8 = New-Object System.Text.UTF8Encoding($false)
$marker = '<script type="application/json" id="bundledTree">null</script>'
New-Item -ItemType Directory -Path $dir -Force | Out-Null
function Write-Log([string]$message) {
    $line = ('[{0}] {1}' -f (Get-Date -Format 'yyyy-MM-dd HH:mm:ss'),$message)
    Write-Host $line
    Add-Content -LiteralPath $log -Value $line -Encoding UTF8
}
function Test-Tree([string]$path) {
    if (!(Test-Path -LiteralPath $path -PathType Leaf)) { throw 'No data file' }
    if ((Get-Item -LiteralPath $path).Length -lt 1000000) { throw 'File is too small for official 1.0 tree' }
    # Use the .NET dictionary parser to preserve case-sensitive JSON keys and avoid PS object key restrictions.
    Add-Type -AssemblyName System.Web.Extensions
    $parser = New-Object System.Web.Script.Serialization.JavaScriptSerializer
    $parser.MaxJsonLength = 40000000
    $parser.RecursionLimit = 200
    $tree = $parser.DeserializeObject([IO.File]::ReadAllText($path))
    if (!$tree.ContainsKey('nodes') -or !$tree.ContainsKey('classes')) { throw 'Missing nodes/classes' }
    $classes = $tree['classes']
    if ($classes -is [System.Collections.IDictionary]) { $classes = @($classes.Values) }
    $duelist = @($classes | Where-Object { $_['name'] -eq 'Duelist' })
    if ($duelist.Count -ne 1) { throw 'Duelist class missing or ambiguous' }
    $asc = @($duelist[0]['ascendancies'] | ForEach-Object { $_['name'] })
    if ('Knight' -notin $asc -or 'Master at Arms' -notin $asc) { throw 'Expected Duelist ascendancies missing' }
    $nodes = $tree['nodes']
    if ($nodes.Count -lt 3000) { throw 'Incomplete passive tree' }
    $positioned = 0
    foreach ($n in $nodes.Values) { if ($n -and $n.ContainsKey('x') -and $n.ContainsKey('y') -and $null -ne $n['x'] -and $null -ne $n['y']) { $positioned++ } }
    if ($positioned -lt 2500) { throw 'Too few node coordinates' }
    return $nodes.Count
}
function Get-File([string]$url,[string]$out,[string]$accept) {
    Remove-Item -LiteralPath $out -Force -ErrorAction SilentlyContinue
    try {
        Invoke-WebRequest -UseBasicParsing -Uri $url -Headers @{Accept=$accept; 'User-Agent'='PoE2-Build-Assist/1.1'} -TimeoutSec 45 -OutFile $out
        return
    } catch { Write-Log ('PowerShell download failed: ' + $_.Exception.Message) }
    $curl = Get-Command curl.exe -ErrorAction SilentlyContinue
    if (!$curl) { throw 'No secondary HTTP client available' }
    & $curl.Source --fail --location --silent --show-error --connect-timeout 12 --max-time 60 --header "Accept: $accept" --header 'User-Agent: PoE2-Build-Assist/1.1' --output $out $url
    if ($LASTEXITCODE -ne 0) { throw ('curl exit code ' + $LASTEXITCODE) }
}
function Extract-Tree([string]$archive,[string]$temp) {
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    $zip = [IO.Compression.ZipFile]::OpenRead($archive)
    try {
        $entries = @($zip.Entries | Where-Object { $_.FullName -match '^[^/]+/data\.json$' })
        if ($entries.Count -ne 1 -or $entries[0].Length -gt 40000000) { throw 'Archive has no unique valid root data.json' }
        Remove-Item -LiteralPath $temp -Force -ErrorAction SilentlyContinue
        [IO.Compression.ZipFileExtensions]::ExtractToFile($entries[0],$temp)
    } finally { $zip.Dispose() }
}
function Save-Tree([string]$temp,[string]$source) {
    $count = Test-Tree $temp
    $hash = (Get-FileHash -LiteralPath $temp -Algorithm SHA256).Hash
    Move-Item -LiteralPath $temp -Destination $cache -Force
    @{patch='1.0.0';commit=$pin;source=$source;sha256=$hash;nodeCount=$count;retrieved=(Get-Date).ToUniversalTime().ToString('o')} | ConvertTo-Json | Set-Content -LiteralPath $manifest -Encoding UTF8
    Write-Log "Accepted $count raw node records; SHA256 $hash"
}
try {
    [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
    $ready = $false
    if (!$Repair -and (Test-Path -LiteralPath $manifest)) {
        try {
            $m = Get-Content -LiteralPath $manifest -Raw | ConvertFrom-Json
            if ($m.commit -ne $pin -or $m.sha256 -ne (Get-FileHash -LiteralPath $cache -Algorithm SHA256).Hash) { throw 'Cache version/checksum mismatch' }
            $count = Test-Tree $cache
            $ready = $true
            Write-Log "Using validated cached export ($count records)"
        } catch { Write-Log ('Cache will be repaired: ' + $_.Exception.Message) }
    }
    if (!$ready) {
        $temp = Join-Path $dir 'download.tmp'
        # Three GitHub interfaces and a release-pinned repository archive; never use main/latest.
        $sources = @(
            "https://raw.githubusercontent.com/grindinggear/poe2-skilltree-export/$pin/data.json",
            'https://raw.githubusercontent.com/grindinggear/poe2-skilltree-export/1.0.0/data.json',
            "https://api.github.com/repos/grindinggear/poe2-skilltree-export/contents/data.json?ref=$pin"
        )
        foreach ($url in $sources) {
            try { Write-Log "Trying $url"; Get-File $url $temp 'application/vnd.github.raw+json'; Save-Tree $temp $url; $ready = $true; break }
            catch { Write-Log ('Source rejected: ' + $_.Exception.Message) }
        }
        if (!$ready) {
            Add-Type -AssemblyName System.IO.Compression.FileSystem
            $archive = Join-Path $dir 'upstream.tmp.zip'
            foreach ($url in @("https://codeload.github.com/grindinggear/poe2-skilltree-export/zip/$pin", "https://github.com/grindinggear/poe2-skilltree-export/archive/$pin.zip")) {
                try {
                    Write-Log "Trying repository archive: $url"
                    Get-File $url $archive 'application/zip'
                    Extract-Tree $archive $temp
                    Save-Tree $temp $url; $ready = $true; break
                } catch { Write-Log ('Archive rejected: ' + $_.Exception.Message) }
                finally { Remove-Item -LiteralPath $archive -Force -ErrorAction SilentlyContinue }
            }
        }
        if (!$ready) {
            # Browser downloads use a different network stack (enterprise proxies / browser VPNs).
            # Only look at the exact pinned archive filename; never scan arbitrary user files.
            $archiveName = "poe2-skilltree-export-$pin.zip"
            $browserUrl = "https://github.com/grindinggear/poe2-skilltree-export/archive/$pin.zip"
            $downloads = Join-Path $env:USERPROFILE 'Downloads'
            try {
                $shell = Get-ItemProperty -LiteralPath 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\User Shell Folders'
                $known = $shell.'{374DE290-123F-4565-9164-39C4925E467B}'
                if ($known) { $downloads = [Environment]::ExpandEnvironmentVariables($known) }
            } catch { }
            $candidates = @((Join-Path $root $archiveName),(Join-Path $downloads $archiveName))
            try {
                if (!(Test-Path -LiteralPath $candidates[0]) -and !(Test-Path -LiteralPath $candidates[1])) {
                    Write-Log 'Trying the official ZIP through your default browser. Accept its normal download prompt if shown; no JSON import is needed.'
                    Start-Process $browserUrl
                }
                $deadline = (Get-Date).AddSeconds(90)
                do {
                    foreach ($candidate in $candidates) {
                        if (Test-Path -LiteralPath $candidate -PathType Leaf) {
                            try { Extract-Tree $candidate $temp; Save-Tree $temp "Browser/local pinned archive: $browserUrl"; $ready = $true; break }
                            catch { Write-Log ('Browser archive not ready or rejected: ' + $_.Exception.Message) }
                        }
                    }
                    if (!$ready) { Start-Sleep -Seconds 3 }
                } while (!$ready -and (Get-Date) -lt $deadline)
            } catch { Write-Log ('Browser fallback failed: ' + $_.Exception.Message) }
        }
        Remove-Item -LiteralPath $temp -Force -ErrorAction SilentlyContinue
    }
    if (!$ready) { throw 'All pinned official download routes failed. See setup.log for the specific errors.' }
    $html = [IO.File]::ReadAllText($template)
    if (!$html.Contains($marker)) { throw 'Application template is damaged' }
    $json = [IO.File]::ReadAllText($cache).Replace('<','\u003c')
    $html = $html.Replace($marker, ('<script type="application/json" id="bundledTree">' + $json + '</script>'))
    [IO.File]::WriteAllText($workspace,$html,$utf8)
    Write-Log 'Opening local workspace. Future launches can run offline.'
    Start-Process -FilePath $workspace
} catch {
    Write-Log ('SETUP FAILED: ' + $_.Exception.Message)
    Write-Host 'Check setup.log. Repair.cmd retries all official routes. Opening browser recovery screen.'
    Start-Process -FilePath $template
    exit 1
}
