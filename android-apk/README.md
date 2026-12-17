# Android APK Build Guide — Safe Drive India

Safe Drive India supports two ways to run on Android in full-screen APK mode:

## Option 1: Instant Android App Install (PWA / WebAPK)
1. Open the live app URL in **Google Chrome on Android**.
2. Tap **APK / App Mode** on the title screen and choose **Install Android App**, or open Chrome's menu (`⋮`) and tap **Install app** / **Add to Home screen**.
3. Android automatically packages and installs a native-feeling WebAPK launcher icon on your home screen with offline caching and full-screen touch controls.

## Option 2: Compile a Standalone `.apk` Binary (Capacitor + Android Studio)
If you want a standalone `.apk` file to sideload or publish on Google Play:

1. Export or clone this repository locally (requires Node.js 20+, JDK 17, and Android Studio / Android SDK).
2. Run the included build script:
   ```bash
   bash android-apk/build-apk.sh
   ```
3. Your compiled APK will be output at:
   `android/app/build/outputs/apk/debug/app-debug.apk`
