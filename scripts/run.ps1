$ErrorActionPreference = "Stop"

$projectRoot = Split-Path -Parent $PSScriptRoot
$srcDir = Join-Path $projectRoot "src"
$outDir = Join-Path $projectRoot "out"
$libDir = Join-Path $projectRoot "lib"
$configDir = Join-Path $projectRoot "config"

New-Item -ItemType Directory -Force -Path $outDir | Out-Null

$connector = Get-ChildItem -Path $libDir -Filter "mysql-connector-j-*.jar" | Sort-Object Name -Descending | Select-Object -First 1
if (-not $connector) {
  throw "MySQL connector jar not found in lib/. Run scripts\download-mysql-connector.ps1 first."
}

$cpCompile = "$($connector.FullName)"
$cpRun = "$outDir;$($connector.FullName);$configDir"

Write-Host "Compiling..."
& javac -encoding UTF-8 -cp $cpCompile -d $outDir (Get-ChildItem -Recurse -Path $srcDir -Filter "*.java" | ForEach-Object { $_.FullName })

Write-Host "Running..."
& java -cp $cpRun com.miniproject.app.Main

