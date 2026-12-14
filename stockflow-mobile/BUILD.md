# Building the StockFlow mobile app

The app uses Expo + EAS Build. The API URL is set in `src/api/client.ts`
(`https://wh-api.smart-life.sa/api`).

## One-time setup

```bash
npm install -g eas-cli
cd stockflow-mobile
npm install
eas login            # use the Expo account that owns projectId be5fd7b7-...
```

## Android test build (APK you can install directly)

```bash
eas build -p android --profile preview
```

When it finishes, EAS gives you a link / QR code to download the `.apk`.

## Store builds

```bash
eas build -p android --profile production   # .aab for Google Play
eas build -p ios --profile production       # needs an Apple Developer account
```

Before each store upload, raise `android.versionCode` and `ios.buildNumber`
in `app.json` (and `version` for a user-visible release), or the store will
reject the build.

Optional, to upload straight from EAS:

```bash
eas submit -p android --latest
eas submit -p ios --latest
```

## Run locally while developing

```bash
npx expo start
```
