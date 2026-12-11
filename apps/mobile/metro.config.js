// Metro config for the npm-workspaces monorepo.
// Expo finds the workspace root on its own. The one extra rule: React and the
// React Native renderers must be single copies. apps/extension uses a different
// React version, so a package hoisted to the root node_modules could otherwise
// resolve a second React and break hooks ("Invalid hook call"). These modules are
// always resolved as if this app imported them itself.
const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

const SINGLETONS = ['react', 'react-dom', 'react-native', 'react-native-web'];
const APP_ENTRY = path.join(__dirname, 'index.ts');

config.resolver.resolveRequest = (context, moduleName, platform) => {
  const isSingleton = SINGLETONS.some((name) => moduleName === name || moduleName.startsWith(`${name}/`));
  const from = isSingleton ? { ...context, originModulePath: APP_ENTRY } : context;
  return context.resolveRequest(from, moduleName, platform);
};

module.exports = config;
