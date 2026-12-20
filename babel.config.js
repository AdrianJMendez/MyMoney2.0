module.exports = function (api) {
  api.cache(true);
  return {
    // The preset ships inside the expo package, so it is resolved through it.
    presets: [require.resolve('expo/internal/babel-preset')],
  };
};
