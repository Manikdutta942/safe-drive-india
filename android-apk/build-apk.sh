#!/usr/bin/env bash
set -euo pipefail

# Build a release/debug Android APK for Safe Drive India using Capacitor.
# Prerequisites on your local machine: Node.js 20+, Java 17+, and Android Studio / Android SDK.

echo "1. Installing Capacitor CLI & Android platform..."
npm install @capacitor/core @capacitor/android
npm install -D @capacitor/cli

echo "2. Building production web bundle (dist/)..."
npm run build

echo "3. Initializing Android Gradle project..."
if [ ! -d "android" ]; then
  npx cap add android
fi
npx cap sync android

echo "4. Compiling debug APK via Gradle..."
cd android
./gradlew assembleDebug

echo "Done! Your APK is at: android/app/build/outputs/apk/debug/app-debug.apk"
