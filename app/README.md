# Ironbound for Android

The same Ironbound game, as a real app on your phone, with steps counted automatically through Health Connect.

## Build it (once per computer, about 30 minutes the first time)

1. **Install Node.js** (the LTS version) from https://nodejs.org. Click through the installer with the defaults.
2. **Install Android Studio** from https://developer.android.com/studio. Open it once and click through its setup wizard with the defaults. It downloads the Android tools. You can close it when the wizard finishes.
3. **Unzip this folder** somewhere easy, like `Documents\ironbound-app`.
4. **Double-click `build.bat`.** A window shows progress through 5 steps. The first build downloads a lot and takes 10–20 minutes.
5. When it says **Done!**, `Ironbound.apk` is in the folder.

If it stops with red text, copy that text to Claude.

## Install it on your phone

1. Get `Ironbound.apk` onto the phone: upload it to Google Drive, email it to yourself, or copy it over a USB cable.
2. Tap the file on the phone. Android asks to allow installs from that app (Drive, Gmail, Files): allow it.
3. Tap **Install**. Google Play Protect may warn that it doesn't recognize the app, because it didn't come from the Play Store. Tap **More details → Install anyway**.

## Bring your hero over

1. In the Claude version: **Settings → Copy backup**.
2. In the app: **Settings**, paste into the restore box, tap **Restore**.

## Turn on step counting

Quest tab → **Travel log** → **Connect**, then allow **Steps** in the Health Connect screen.
Steps are collected each time you open the app, or when you tap **Collect steps**.

- Steps count from the day you connect.
- Every 100 steps = +1 XP, every 500 = 1 gold, every 200 = 1 boss damage, up to 12,000 rewarded steps a day.
- A day with 7,000+ steps counts toward your weekly goal (up to 2 days a week).
- Only steps from your phone's own counter or a fitness tracker count. Steps typed into other apps don't.

## Updates

Game updates install themselves. The app checks for a new version each time it opens, downloads it in the background, and switches to it the next time you leave the app. Everyone who has the app gets it, with no reinstalling. Saves aren't touched.

Updates come from a free GitHub Pages site. While building, `build.bat` asks once for your GitHub username; that's where the app looks. Claude publishes new versions there.

Rarely, a change needs a new install (for example, a new phone permission). Claude will say so. Then run `build.bat` again **on the same computer** and install the new `Ironbound.apk` over the old one. An APK built on a different computer can't install over the old one.

## Not in the app yet

- **The guild** still lives in the Claude version. Bringing it to the app needs an online database, planned for a later version.
- **iPhone** isn't supported yet.
