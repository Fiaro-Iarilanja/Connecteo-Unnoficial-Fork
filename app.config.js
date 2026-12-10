const appJson = require('./app.json');

const mapsPlugin = appJson.expo.plugins.find(
  (plugin) => Array.isArray(plugin) && plugin[0] === 'react-native-maps'
);
const fallbackGoogleApiKey =
  (mapsPlugin && mapsPlugin[1] && mapsPlugin[1].androidGoogleMapsApiKey) || undefined;

const googleApiKey = process.env.EXPO_PUBLIC_GOOGLE_API_KEY || fallbackGoogleApiKey;

module.exports = {
  ...appJson,
  expo: {
    ...appJson.expo,
    plugins: appJson.expo.plugins.map((plugin) => {
      if (Array.isArray(plugin) && plugin[0] === 'react-native-maps' && googleApiKey) {
        return [
          plugin[0],
          {
            ...plugin[1],
            androidGoogleMapsApiKey: googleApiKey,
            iosGoogleMapsApiKey: googleApiKey,
          },
        ];
      }

      return plugin;
    }),
  },
};
