// Reads app.json and sets the Android versionCode from the build number,
// so every GitHub build installs over the previous one.
module.exports = ({ config }) => ({
  ...config,
  android: {
    ...config.android,
    versionCode: Number(process.env.VERSION_CODE || 1),
  },
  version: process.env.VERSION_NAME || config.version,
});
