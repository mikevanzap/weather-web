# Synchronizuje webové soubory do Android projektu (app/src/main/assets/www)
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$dest = Join-Path $root "android-app\app\src\main\assets\www"

if (Test-Path $dest) { Remove-Item -Recurse -Force $dest }
New-Item -ItemType Directory -Force -Path $dest | Out-Null

Copy-Item -Path (Join-Path $root "index.html") -Destination $dest
Copy-Item -Path (Join-Path $root "styles.css") -Destination $dest
Copy-Item -Path (Join-Path $root "manifest.json") -Destination $dest
Copy-Item -Recurse -Path (Join-Path $root "assets") -Destination (Join-Path $dest "assets")
Copy-Item -Recurse -Path (Join-Path $root "js") -Destination (Join-Path $dest "js")
# Nikdy nekopírovat lokální tajný soubor s API klíčem do verzovaných Android assetů
$localCfgDest = Join-Path $dest "js\local-config.js"
if (Test-Path $localCfgDest) { Remove-Item -Force $localCfgDest }
Copy-Item -Recurse -Path (Join-Path $root "vendor") -Destination (Join-Path $dest "vendor")

Write-Output "Synced web assets into $dest"
