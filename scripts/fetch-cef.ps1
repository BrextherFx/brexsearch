param(
    [string]$CefVersion = '158.0.0+158.0.6',
    [switch]$Force
)

$ErrorActionPreference = 'Stop'
$repoRoot = Split-Path -Parent $PSScriptRoot
$destDir = Join-Path $repoRoot 'third_party\cef'
New-Item -ItemType Directory -Force -Path (Join-Path $repoRoot 'third_party') | Out-Null

if ((Test-Path (Join-Path $destDir 'archive.json')) -and -not $Force) {
    Write-Output "CEF SDK already present at $destDir"
    exit 0
}

Write-Output "Fetching CEF binary SDK ($CefVersion) into $destDir ..."
$exportBin = Get-Command export-cef-dir.exe -ErrorAction SilentlyContinue
if ($exportBin) {
    & $exportBin.Source --force $destDir
} else {
    cargo install export-cef-dir --version $CefVersion --locked
    & export-cef-dir --force $destDir
}
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
Write-Output "CEF SDK ready at $destDir"
