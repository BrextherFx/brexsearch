param(
    [string]$Version = '',
    [string]$PfxPath = $env:BREXSEARCH_PFX_PATH,
    [string]$PfxPassword = $env:BREXSEARCH_PFX_PASSWORD,
    [string]$CertThumbprint = $env:BREXSEARCH_CERT_THUMBPRINT
)

$ErrorActionPreference = 'Stop'
$repoRoot = Split-Path -Parent $PSScriptRoot
if (-not $Version) {
    $cargoToml = Get-Content (Join-Path $repoRoot 'Cargo.toml') -Raw
    if ($cargoToml -match 'version\s*=\s*"([^"]+)"') {
        $Version = $Matches[1]
    } else {
        throw 'Could not determine version from Cargo.toml'
    }
}

$signTool = Get-ChildItem 'C:\Program Files (x86)\Windows Kits\10\bin' -Recurse -Filter 'signtool.exe' -ErrorAction SilentlyContinue |
    Where-Object { $_.FullName -like '*\x64\signtool.exe' } |
    Sort-Object FullName -Descending |
    Select-Object -First 1 -ExpandProperty FullName

function Invoke-CodeSign([string]$FilePath) {
    if (-not $signTool) { return $false }
    if ($PfxPath -and (Test-Path $PfxPath)) {
        $args = @('sign', '/fd', 'SHA256', '/tr', 'http://timestamp.digicert.com', '/td', 'SHA256', '/f', $PfxPath)
        if ($PfxPassword) { $args += @('/p', $PfxPassword) }
        $args += $FilePath
        & $signTool @args
        if ($LASTEXITCODE -ne 0) { throw "signtool failed for $FilePath" }
        return $true
    }
    if ($CertThumbprint) {
        & $signTool sign /fd SHA256 /tr http://timestamp.digicert.com /td SHA256 /sha1 $CertThumbprint $FilePath
        if ($LASTEXITCODE -ne 0) { throw "signtool failed for $FilePath" }
        return $true
    }
    return $false
}

Push-Location $repoRoot
try {
    cargo test --workspace
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

    cargo build --release --workspace
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

    $dist = Join-Path $repoRoot 'dist'
    New-Item -ItemType Directory -Force -Path $dist | Out-Null
    $exeOut = Join-Path $dist 'BrexSearch.exe'
    Copy-Item (Join-Path $repoRoot 'target\release\BrexSearch.exe') $exeOut -Force

    $signedExe = Invoke-CodeSign $exeOut
    if ($signedExe) { Write-Output 'Signed BrexSearch.exe with Authenticode certificate.' }

    $iscc = "$env:LOCALAPPDATA\Programs\Inno Setup 6\ISCC.exe"
    if (-not (Test-Path $iscc)) { throw "Inno Setup ISCC.exe not found at $iscc" }

    $setupOut = Join-Path $dist "BrexSearchSetup-$Version-win-x64.exe"
    for ($i = 0; $i -lt 5; $i++) {
        try { if (Test-Path $setupOut) { Remove-Item $setupOut -Force }; break }
        catch { Start-Sleep -Milliseconds 800 }
    }
    & $iscc (Join-Path $repoRoot 'installer\BrexSearchSetup.iss') | Out-Null
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
    $null = Invoke-CodeSign $setupOut

    $stage = Join-Path $env:TEMP ("brex_portable_${Version}_" + [guid]::NewGuid().ToString('N'))
    New-Item -ItemType Directory -Force -Path $stage | Out-Null
    Copy-Item $exeOut (Join-Path $stage 'BrexSearch.exe') -Force
    Copy-Item (Join-Path $repoRoot 'README.md') (Join-Path $stage 'README.md') -Force
    $zipOut = Join-Path $dist "BrexSearch-$Version-win-x64-portable.zip"
    if (Test-Path $zipOut) { Remove-Item $zipOut -Force }
    Compress-Archive -Path (Join-Path $stage '*') -DestinationPath $zipOut -CompressionLevel Optimal
    Remove-Item $stage -Recurse -Force

    $lines = foreach ($f in @($setupOut, $zipOut, $exeOut)) {
        $h = (Get-FileHash $f -Algorithm SHA256).Hash.ToLowerInvariant()
        $name = Split-Path $f -Leaf
        "$h  $name"
    }
    Set-Content -Path (Join-Path $dist 'CHECKSUMS.txt') -Value $lines -Encoding ASCII
    Write-Output 'Built Checksums:'
    Get-Content (Join-Path $dist 'CHECKSUMS.txt')

    $defender = "$env:ProgramFiles\Windows Defender\MpCmdRun.exe"
    if (Test-Path $defender) {
        & $defender -Scan -ScanType 3 -File $exeOut
        if ($LASTEXITCODE -ne 0) { throw "Defender flagged $exeOut" }
        & $defender -Scan -ScanType 3 -File $setupOut
        if ($LASTEXITCODE -ne 0) { throw "Defender flagged $setupOut" }
    }
}
finally {
    Pop-Location
}
