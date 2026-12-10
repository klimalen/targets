const { withEntitlementsPlist } = require('expo/config-plugins');

/**
 * expo-notifications' config plugin always writes aps-environment, which makes
 * the App Store profile require the Push Notifications capability and an APNs
 * key. These reminders are scheduled on the phone, so the entitlement is removed
 * after that plugin runs.
 */
function withoutPushEntitlement(config) {
  return withEntitlementsPlist(config, (config) => {
    delete config.modResults['aps-environment'];
    return config;
  });
}

module.exports = withoutPushEntitlement;
