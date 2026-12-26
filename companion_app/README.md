# Minecraft AI Player — Android app

This folder contains the first Flutter Android app foundation.

## Current milestone
- Native Flutter app UI for server edition, hostname, port, bot profile, Java authentication choice, and owner allowlist.
- Local configuration persistence using SharedPreferences.
- No Railway API or remote bot-hosting dependency in this app.
- START is intentionally disabled until the embedded Node.js runtime and Java/Bedrock adapters are integrated and tested.

## Build prerequisites
- Flutter stable SDK (Dart 3.4+)
- Android SDK / Android Studio
- Android device or emulator

From this folder:
```sh
flutter pub get
flutter analyze
flutter test
flutter build apk --debug
```

## Architecture target
Flutter UI -> Android foreground service -> embedded Node.js runtime -> Java (Mineflayer) or Bedrock (bedrock-protocol) adapter.

The runtime is not implemented in this milestone. Package compatibility, native libraries, Microsoft/Xbox sign-in, Android background execution, and actual server connections must be validated before enabling START.
