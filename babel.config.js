// babel-preset-expo (Expo SDK 50) + react-native-reanimated plugin.
// The Reanimated plugin MUST stay last in the plugins array.
module.exports = function (api) {
  api.cache(true);
  return {
    presets: ['babel-preset-expo'],
    plugins: ['react-native-reanimated/plugin'],
  };
};
