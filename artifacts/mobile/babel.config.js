const Module = require('module');
const path = require('path');

// Ensure react-native-worklets/plugin can resolve @babel/* peer packages inside pnpm's virtual store
const babelCoreDir = path.dirname(require.resolve('@babel/core'));
const origResolveFilename = Module._resolveFilename;
if (!Module.__zenoBabelResolvePatched) {
  Module.__zenoBabelResolvePatched = true;
  Module._resolveFilename = function (request, parent, isMain, options) {
    try {
      return origResolveFilename.call(this, request, parent, isMain, options);
    } catch (err) {
      if (request.startsWith('@babel/')) {
        return origResolveFilename.call(this, request, parent, isMain, {
          ...(options || {}),
          paths: [babelCoreDir, ...(options?.paths || [])],
        });
      }
      throw err;
    }
  };
}

module.exports = function (api) {
  api.cache(true);
  return {
    presets: [['babel-preset-expo', { unstable_transformImportMeta: true }]],
    plugins: [
      // Explicitly register expo-router plugin because hasModule('expo-router') fails
      // when babel-preset-expo is loaded from the workspace root node_modules,
      // since expo-router only exists in artifacts/mobile/node_modules/
      require('babel-preset-expo/build/expo-router-plugin').expoRouterBabelPlugin,
      // Explicitly register react-native-worklets/plugin for the same monorepo resolution reason (must be last)
      require('react-native-worklets/plugin'),
    ],
  };
};
