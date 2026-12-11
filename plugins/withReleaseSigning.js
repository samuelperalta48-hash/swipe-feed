// Config plugin: signs release builds with the keystore in /signing,
// so every new APK installs over the old one on the phone.
// Passwords come from environment variables (set in the GitHub workflow).
const { withAppBuildGradle } = require('expo/config-plugins');

const RELEASE_BLOCK = `
        release {
            storeFile file("../../signing/swipefeed.keystore")
            storePassword System.getenv("SIGNING_STORE_PASSWORD") ?: "swipefeedkey"
            keyAlias System.getenv("SIGNING_KEY_ALIAS") ?: "swipefeed"
            keyPassword System.getenv("SIGNING_KEY_PASSWORD") ?: "swipefeedkey"
        }`;

module.exports = function withReleaseSigning(config) {
  return withAppBuildGradle(config, (cfg) => {
    let src = cfg.modResults.contents;
    if (!src.includes('swipefeed.keystore')) {
      src = src.replace(
        /signingConfigs\s*\{\s*debug\s*\{[^}]*\}/,
        (match) => match + RELEASE_BLOCK
      );
      src = src.replace(
        /(release\s*\{[^{}]*?)signingConfig signingConfigs\.debug/,
        '$1signingConfig signingConfigs.release'
      );
    }
    cfg.modResults.contents = src;
    return cfg;
  });
};
