# Swipe Feed

A small native Android app: a full-screen vertical swipe feed of videos and images from
[Wikimedia Commons](https://commons.wikimedia.org/). No account or API key.

- **Videos / Images** switch at the top; swipe up and down.
- Tap a video to pause, tap the speaker to mute. Tap an image to switch between fill and fit.
- The credit at the bottom shows the author and license; tap it to open the file's page.
- Search (magnifier, top left) for a topic, or use the default mix.

## Offline

Settings (gear, top right) → **Save a batch now** downloads videos (480p, up to 60 s) and images
to the phone. With no connection, or with **Show only saved items** on, the feed uses them.

- Wi-Fi only by default.
- Space cap: 250 MB / 500 MB (default) / 1 GB. Old items are removed to stay under it.
- **Delete saved items** frees the space.
- On Wi-Fi the batch refreshes about twice a day while the app is open.

## Build

Pushing to `main` builds a signed release APK with GitHub Actions and publishes it on the
Releases page. Locally: `gradle :app:assembleRelease` (JDK 17, Android SDK 35).

Java only, no Kotlin. Libraries: Media3 ExoPlayer, ViewPager2, RecyclerView.
