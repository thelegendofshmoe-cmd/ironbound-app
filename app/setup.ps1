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
# The Android build tools (Gradle 8.14) run on Java 17-24. Newer Java (like 25) fails with
# "Unsupported class file major version 69", so pick a supported Java even if a newer one is the default.
function Get-JavaMajor($jdk) {
  $rel = Join-Path $jdk 'release'
  if (-not (Test-Path $rel)) { return 0 }
  $m = Select-String -Path $rel -Pattern '^JAVA_VERSION="?(\d+)' | Select-Object -First 1
  if ($m) { return [int]$m.Matches[0].Groups[1].Value } else { return 0 }
}
$candidates = @()
foreach ($root in @("$env:ProgramFiles\Eclipse Adoptium", "$env:ProgramFiles\Microsoft", "$env:ProgramFiles\Zulu", "$env:ProgramFiles\Java", "$env:ProgramFiles\Amazon Corretto")) {
  if (Test-Path $root) { Get-ChildItem $root -Directory | Sort-Object Name -Descending | ForEach-Object { $candidates += $_.FullName } }
}
foreach ($j in @($env:JAVA_HOME, "$env:ProgramFiles\Android\Android Studio\jbr", "$env:ProgramFiles\Android\Android Studio\jre")) { if ($j) { $candidates += $j } }
$java = $null
foreach ($c in $candidates) { $v = Get-JavaMajor $c; if ($v -ge 17 -and $v -le 24) { $java = $c; break } }
if (-not $java) {
  Stop-With "This build needs Java 21 (the Java that came with Android Studio is too new for it). Install Java 21 by pasting this into PowerShell and pressing Enter, then run the build again:`n`n    winget install EclipseAdoptium.Temurin.21.JDK"
}
$env:JAVA_HOME = $java
Write-Host "Using Java $(Get-JavaMajor $java) from $java"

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
# Step counting (Health Connect) needs Android 8.0+ (minSdk 26).
$vars = 'android\variables.gradle'
if (Test-Path $vars) { (Get-Content $vars -Raw) -replace 'minSdkVersion = 2[0-5]\b', 'minSdkVersion = 26' | Set-Content $vars -NoNewline }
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
# Sign in with Google only works once this computer's app fingerprint (SHA-1) is added in Firebase.
$sha1 = $null
$ks = Join-Path $env:USERPROFILE '.android\debug.keystore'
$kt = Join-Path $java 'bin\keytool.exe'
if ((Test-Path $ks) -and (Test-Path $kt)) {
  $eap = $ErrorActionPreference; $ErrorActionPreference = 'Continue'
  try {
    $line = & $kt -list -v -keystore $ks -alias androiddebugkey -storepass android 2>&1 | ForEach-Object { "$_" } | Select-String 'SHA1:' | Select-Object -First 1
    if ($line) { $sha1 = ($line.ToString() -replace '^.*SHA1:\s*', '').Trim() }
  } catch { $sha1 = $null }
  $ErrorActionPreference = $eap
}
if ($sha1) { Set-Content -Path .\sha1.txt -Value $sha1 -Encoding ascii }
Write-Host ""
Write-Host "Done! Ironbound.apk is in this folder:" -ForegroundColor Green
Write-Host "  $PSScriptRoot\Ironbound.apk"
Write-Host "Send it to your phone (Google Drive, email, or a USB cable) and tap it to install."
if ($sha1) {
  Write-Host ""
  Write-Host "For Sign in with Google, this computer's app fingerprint (SHA-1) is:" -ForegroundColor Yellow
  Write-Host "  $sha1"
  Write-Host "It's also saved in sha1.txt in this folder. Add it once in Firebase (Claude has the steps)."
}
Write-Host ""
Read-Host "Press Enter to close"
