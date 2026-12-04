const { withAndroidManifest } = require('@expo/config-plugins');

module.exports = function withPurchaseSafeLaunchMode(config) {
  return withAndroidManifest(config, (modConfig) => {
    const activities = modConfig.modResults.manifest.application?.[0]?.activity ?? [];
    const mainActivity = activities.find((activity) => (
      activity.$['android:name']?.endsWith('.MainActivity')
      || activity.$['android:name'] === 'MainActivity'
    ));

    if (!mainActivity) {
      throw new Error('Could not find the Android main activity to configure RevenueCat purchases.');
    }

    mainActivity.$['android:launchMode'] = 'singleTop';
    return modConfig;
  });
};
