const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

// Monorepo root and project root
const projectRoot = __dirname;
const monorepoRoot = path.resolve(projectRoot, '../..');

const config = getDefaultConfig(projectRoot);

// 1. Watch all files within the monorepo
config.watchFolders = [monorepoRoot];

// 2. Let Metro know where to resolve packages and in what order
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, 'node_modules'),
  path.resolve(monorepoRoot, 'node_modules'),
];

// 3. Force resolution of singletons & workspace packages for pnpm isolated dependency layout
config.resolver.extraNodeModules = {
  'react-native': path.resolve(projectRoot, 'node_modules/react-native'),
  'react': path.resolve(projectRoot, 'node_modules/react'),
  'expo': path.resolve(projectRoot, 'node_modules/expo'),
  '@rms/constants': path.resolve(monorepoRoot, 'packages/constants'),
  '@rms/types': path.resolve(monorepoRoot, 'packages/types'),
  '@rms/validators': path.resolve(monorepoRoot, 'packages/validators'),
};

module.exports = config;
