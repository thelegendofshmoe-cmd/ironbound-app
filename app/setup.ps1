# Ironbound: builds the Android app on Windows. Run it with build.bat (double-click).
# The first run takes 10-20 minutes because it downloads the Android build tools. Later runs take 1-3 minutes.
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot

function Stop-With($msg) { Write-Host ""; Write-Host $msg -ForegroundColor Red; Write-Host ""; Read-Host "Press Enter to close"; exit 1 }

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  Stop-With "Node.js isn't installed. Install the LTS version from https://nodejs.org, then double-click build.bat again."
}
if (-not $env:ANDROID_HOME) { $sdk = Join-Path $env:LOCALAPPDATA 'Android\Sdk'; if (Test-Path $sdk) { $env:ANDROID_HOME = $sdk } }
if (-not $env:ANDROID_HOME -or -not (Test-Path $env:ANDROID_HOME)) {
  Stop-With "The Android SDK wasn't found. Install Android Studio from https://developer.android.com/studio, open it once and click through its setup wizard (the defaults are fine), then double-click build.bat again."
}
if (-not $env:JAVA_HOME) {
  foreach ($j in @("$env:ProgramFiles\Android\Android Studio\jbr", "$env:ProgramFiles\Android\Android Studio\jre")) { if (Test-Path $j) { $env:JAVA_HOME = $j; break } }
}
if (-not $env:JAVA_HOME) { Stop-With "Java wasn't found. It comes with Android Studio: make sure Android Studio is installed in its default folder." }

Write-Host "1/5  Installing packages..." -ForegroundColor Cyan
npm install --no-audit --no-fund
if ($LASTEXITCODE -ne 0) { Stop-With "npm install failed. Check your internet connection and try again." }

if (-not (Test-Path android)) {
  Write-Host "2/5  Creating the Android project..." -ForegroundColor Cyan
  npx cap add android
  if ($LASTEXITCODE -ne 0) { Stop-With "Creating the Android project failed." }
} else { Write-Host "2/5  Android project already exists" -ForegroundColor Cyan }

Write-Host "3/5  Setting up updates and the app icon..." -ForegroundColor Cyan
# Where the app checks for updates: a GitHub Pages site. Asked once, then remembered in www\update.json.
$cfg = Get-Content www\update.json -Raw | ConvertFrom-Json
if (-not $cfg.url) {
  Write-Host ""
  Write-Host "Automatic updates come from a GitHub Pages site." -ForegroundColor Yellow
  $gh = Read-Host "Your GitHub username (leave blank to skip updates for now)"
  if ($gh) {
    $repo = Read-Host "Repository name (press Enter for ironbound-app)"
    if (-not $repo) { $repo = 'ironbound-app' }
    $cfg.url = "https://$($gh.Trim().ToLower()).github.io/$($repo.Trim())/version.json"
    ($cfg | ConvertTo-Json) | Set-Content www\update.json -Encoding ascii
    Write-Host "Updates will come from $($cfg.url)"
  }
}
$res = 'android\app\src\main\res'
Get-ChildItem icons -Directory | ForEach-Object {
  $dest = Join-Path $res $_.Name
  if (Test-Path $dest) { Copy-Item (Join-Path $_.FullName '*.png') $dest -Force }
}
# Use the PNG icons instead of the default adaptive (vector) icon.
Remove-Item (Join-Path $res 'mipmap-anydpi-v26\ic_launcher*.xml') -ErrorAction SilentlyContinue
# Portrait only, like a phone app.
$manifest = 'android\app\src\main\AndroidManifest.xml'
$m = Get-Content $manifest -Raw
if ($m -notmatch 'screenOrientation') {
  $m = $m -replace '(<activity\s)', '$1android:screenOrientation="portrait" '
  Set-Content $manifest $m -NoNewline
}

Write-Host "4/5  Copying the game into the app..." -ForegroundColor Cyan
npx cap sync android
if ($LASTEXITCODE -ne 0) { Stop-With "Syncing the app failed." }

Write-Host "5/5  Building the app (the first time takes a while)..." -ForegroundColor Cyan
Push-Location android
.\gradlew.bat assembleDebug
$ok = $LASTEXITCODE -eq 0
Pop-Location
if (-not $ok) { Stop-With "The build failed. Copy the red text above and send it to Claude." }

Copy-Item android\app\build\outputs\apk\debug\app-debug.apk .\Ironbound.apk -Force
Write-Host ""
Write-Host "Done! Ironbound.apk is in this folder:" -ForegroundColor Green
Write-Host "  $PSScriptRoot\Ironbound.apk"
Write-Host "Send it to your phone (Google Drive, email, or a USB cable) and tap it to install."
Write-Host ""
Read-Host "Press Enter to close"
