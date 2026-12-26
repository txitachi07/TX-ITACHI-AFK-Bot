# Firebase cloud sync setup

The app is being prepared to sync account-owned settings with Firebase. This does **not** move the Minecraft bot runtime or its live memory off the Android phone.

## What belongs in Firebase

- Server profiles (edition, hostname, port and profile label)
- Bot display name and owner gamertag allowlist
- Non-secret app preferences

Do not upload Microsoft passwords, Xbox tokens, Java session tokens, Firebase service-account keys, or other credentials to Firestore. Keep device authentication material in Android Keystore-backed secure storage.

Firestore stores structured settings. Firebase Storage should only be added later if the app needs user files such as exported task logs or building plans.

## Required one-time project setup

1. Create a Firebase project in the Firebase Console.
2. Add an Android app using the exact Android application ID from `companion_app/android/app/build.gradle` (or `build.gradle.kts`). Do not guess this value.
3. Enable **Authentication → Sign-in method → Email/Password** (or another sign-in provider chosen for the product).
4. Create a Cloud Firestore database.
5. From a machine with Flutter and the Firebase CLI installed, install FlutterFire CLI and run:

   ```bash
   dart pub global activate flutterfire_cli
   flutterfire configure
   ```

   Select the Firebase project and Android app. This generates `lib/firebase_options.dart`. Keep the generated file in the app source; it contains public app configuration, not server credentials.

6. Apply restrictive Firestore rules. A starting point for per-user settings is:

   ```javascript
   rules_version = '2';
   service cloud.firestore {
     match /databases/{database}/documents {
       match /users/{userId}/settings/{document=**} {
         allow read, write: if request.auth != null
                            && request.auth.uid == userId;
       }
     }
   }
   ```

7. Run `flutter pub get`, then `flutter analyze` and build the Android APK.

## Data model

Use a user-scoped document such as:

```text
users/{uid}/settings/app
  schemaVersion: 1
  activeProfileId: "default"
  profiles: [
    {
      id: "default",
      edition: "Bedrock",
      host: "example.org",
      port: 19132,
      botName: "MyCompanion",
      owners: ["OwnerGamertag"]
    }
  ]
  updatedAt: server timestamp
```

Validate hostnames, ports (1–65535), edition values and owner-list size in the app before writing. The backend/runtime must independently enforce owner authorization; a client-side owner list is not a security boundary.

## Important behaviour and limitations

- Cloud sync requires internet access and a signed-in Firebase user.
- The app should retain a small local cache so settings remain readable while offline; successful cloud sync should be the source of truth when online.
- Firebase does not host or run the Minecraft bot. The bot runtime still runs on the Android device as requested.
- Removing app data or reinstalling should not erase cloud settings, provided the user signs back into the same account.
- Do not enable public read/write Firestore rules.
- The Firebase project owner must configure billing/quotas and review regional data requirements before public release.

## Current status

Firebase package dependencies are added. Cloud sync is **not active yet** because this repository does not contain a Firebase project configuration, and the project owner must create the Firebase project and register the Android app. After that configuration is supplied, wire Firebase initialization, sign-in, Firestore reads/writes, conflict handling and offline cache into the app.
