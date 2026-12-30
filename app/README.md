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

## Reminders

Settings → **Reminders**. Turn on workout reminders (pick the days and a time) or water reminders (how often, and between which hours). Both are off until you turn them on, and Android asks to allow notifications the first time.

- The phone sends them itself, even with the app closed or after a restart. There's no server.
- You don't get a workout reminder on a day you've already trained.
- Workout reminders are set 4 weeks ahead each time you open the app, so they stop if you don't open it for 4 weeks.
- They need an app built after reminders were added (`@capacitor/local-notifications` in `package.json`). Older installs still get game updates, and Settings says the newer app is needed.

## Updates

Game updates install themselves. The app checks for a new version each time it opens, downloads it in the background, and switches to it the next time you leave the app. Everyone who has the app gets it, with no reinstalling. Saves aren't touched.

Updates come from a free GitHub Pages site. While building, `build.bat` asks once for your GitHub username; that's where the app looks. Claude publishes new versions there.

Rarely, a change needs a new install (for example, a new phone permission). Claude will say so. Then run `build.bat` again **on the same computer** and install the new `Ironbound.apk` over the old one. An APK built on a different computer can't install over the old one.

## Guild security

The guild's online database is Firebase. Its security rules live in the Firebase console, not in this folder, so check them there once:

1. Open https://console.firebase.google.com, pick the Ironbound project, then **Firestore Database → Rules**.
2. If the rules say `allow read, write: if true;` or have a date in them (test mode), anyone could change or delete any player's card.
3. Replace them with the contents of `firebase/firestore.rules` from this folder and press **Publish**.

With those rules, each player can only change their own card, and only the guild leader can rename the guild or pass on leadership.

## Sign in with Google

Settings → **Online save** → **Continue with Google** signs in with a Google account already on the phone, with no password to type. It needs three things, done once:

1. **Firebase:** Authentication → Sign-in method → Add new provider → **Google** → Enable, pick your support email, Save.
2. **This build:** run `build.bat`. At the end it shows this computer's app fingerprint (SHA-1) and saves it in `sha1.txt`.
3. **Firebase again:** Project settings (gear icon) → Your apps → **Add app** → Android. Package name `com.ironbound.gymquest`, paste the SHA-1, Register app. You can skip downloading `google-services.json`.

Email sign-in keeps working the whole time.

## Not in the app yet

- **iPhone** isn't supported yet.
