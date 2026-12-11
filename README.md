# Swipe Feed

A TikTok-style vertical feed for Android that shows free videos and photos from [Pexels](https://www.pexels.com).

- **Videos** button: only vertical (portrait) videos, autoplay, loop, tap to pause, mute button, progress bar.
- **Images** button: only images (portrait), tap to switch between filling the screen and showing the whole photo.
- Full-screen swipe up/down, endless loading, pull down at the top to refresh.
- Search (magnifier, top left), or the default "Mix" of topics.
- Dark UI. Every item credits its creator and links to Pexels.

## Install on the phone

1. Open the latest release on this repo, download `SwipeFeed.apk` on the phone.
2. Open it. If Android asks, allow installs from your browser or Files app, then tap Install.
3. Open Swipe Feed. Settings opens the first time: paste your Pexels API key and tap **Save key**.

Every build is signed with the same key (`signing/swipefeed.keystore`), so new builds install over the old one.

## Pexels API key

Free: sign up at https://www.pexels.com/api/ and request a key. The key is saved only on the phone
(AsyncStorage). It is never in this repo.

## Project layout

```
App.js                         app shell: mode state, feeds, top bar, sheets
index.js                       entry point
app.json / app.config.js       Expo config (package org.samuel.swipefeed; versionCode = build number)
plugins/withReleaseSigning.js  config plugin that signs release builds with signing/swipefeed.keystore
src/api/pexels.js              Pexels API service (videos + photos, portrait filter, best MP4 pick)
src/storage/settings.js        API key + mute setting on the phone
src/components/Feed.js         vertical paging feed (FlatList), paging, endless loading
src/components/VideoCard.js    full-screen video page (expo-video)
src/components/ImageCard.js    full-screen image page (expo-image)
src/components/Attribution.js  "Video by / Photo by ... on Pexels" credit with links
src/components/TopBar.js       Videos / Images buttons, search, settings
src/components/SearchSheet.js  search box + topic chips
src/components/SettingsScreen.js  paste / test / remove API key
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
