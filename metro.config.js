const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

config.maxWorkers = 1;

if (process.platform === 'win32') {
  const { default: NativeWatcher } = require('@expo/metro-file-map/build/watchers/NativeWatcher');

  // Avoid Metro's per-directory fallback scan, which times out on this dependency tree.
  NativeWatcher.isSupported = () => true;
}

module.exports = config;
