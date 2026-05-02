$ErrorActionPreference = "Stop"

$projectRoot = Split-Path -Parent $PSScriptRoot
$libDir = Join-Path $projectRoot "lib"
New-Item -ItemType Directory -Force -Path $libDir | Out-Null

$version = "8.4.0"
$jarName = "mysql-connector-j-$version.jar"
$jarPath = Join-Path $libDir $jarName

if (Test-Path $jarPath) {
  Write-Host "Already exists: $jarPath"
  exit 0
}

$url = "https://repo1.maven.org/maven2/com/mysql/mysql-connector-j/$version/$jarName"
Write-Host "Downloading $url"
Invoke-WebRequest -Uri $url -OutFile $jarPath

Write-Host "Saved to $jarPath"

