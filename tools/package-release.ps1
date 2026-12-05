$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $PSScriptRoot
$extDir = Join-Path $root "extension"
$distDir = Join-Path $root "dist"
$manifest = Get-Content (Join-Path $extDir "manifest.json") -Raw | ConvertFrom-Json
$version = $manifest.version
$zipPath = Join-Path $distDir "formsnap-pro-v$version.zip"

if (!(Test-Path $distDir)) {
  New-Item -ItemType Directory -Path $distDir | Out-Null
}
if (Test-Path $zipPath) {
  Remove-Item $zipPath -Force
}

Compress-Archive -Path (Join-Path $extDir "*") -DestinationPath $zipPath -CompressionLevel Optimal
$hash = (Get-FileHash $zipPath -Algorithm SHA256).Hash
Write-Output "Packaged: $zipPath"
Write-Output "SHA-256:  $hash"
