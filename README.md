# Swipe Feed

A TikTok-style vertical feed for Android with free videos and photos from
[Wikimedia Commons](https://commons.wikimedia.org). No account, no API key.

- **Videos** button: Commons videos (vertical ones first), autoplay, loop, tap to pause, mute, progress bar.
- **Images** button: Commons photos (portrait first), tap to switch between fill and whole photo.
- Full-screen swipe up/down, endless loading, pull down at the top to refresh, search.
- **Offline:** Settings > Save a batch now downloads videos and images to the phone (Wi-Fi only by default,
  and a fresh batch when the app opens on Wi-Fi, at most twice a day). With no connection the feed switches to
  the saved items by itself; the cloud button at the top shows saved items on purpose.
- Every item shows its author and license and links to its Commons page.
- Sends a descriptive User-Agent, as Wikimedia's API policy asks.

## Install on the phone

1. Open the latest release on this repo and download `SwipeFeed.apk` on the phone.
2. Open it. If Android asks, allow installs from your browser or Files app, then tap Install.

Every build is signed with the same key (`signing/swipefeed.keystore`), so new builds install over the old one.

## Project layout

```
App.js                         app shell: mode state, feeds, top bar, sheets
index.js                       entry point
app.json / app.config.js       Expo config (package org.samuel.swipefeed; versionCode = build number)
plugins/withReleaseSigning.js  config plugin that signs release builds with signing/swipefeed.keystore
src/api/commons.js             Wikimedia Commons API service (videos, images, credits, stream pick)
src/storage/offline.js         offline library: downloads a batch + manifest with credits
src/storage/settings.js        settings on the phone
src/components/Feed.js         vertical paging feed (FlatList), paging, endless loading
src/components/VideoCard.js    full-screen video page (expo-video)
src/components/ImageCard.js    full-screen image page (expo-image)
src/components/Attribution.js  author, license and Commons link on each item
src/components/TopBar.js       Videos / Images buttons, search, saved toggle, settings
scripts/smoke-commons.mjs      build-time check that Commons returns items
src/components/SearchSheet.js  search box + topic chips
src/components/SettingsScreen.js  offline batch, Wi-Fi only, counts, about
src/theme.js                   colors
.github/workflows/build.yml    builds the APK on GitHub and publishes a release
```

## Build it yourself

GitHub Actions builds it on every push to `main` (`npx expo prebuild` then Gradle `assembleRelease`).
Locally, with Node 22, JDK 17 and the Android SDK:

```
npm ci
npx expo prebuild --platform android
cd android && ./gradlew assembleRelease
```

To try it in development: `npx expo run:android` (this app uses native modules, so Expo Go is not enough).
