const path = require('node:path')
const { getDefaultConfig } = require('expo/metro-config')

const config = getDefaultConfig(__dirname)
const shared = path.join(__dirname, '../shared/src')
const platform = path.join(__dirname, 'src/platform')

/** Parts of Node that the shared code uses, written for Android. */
const NODE = {
  'node:crypto': 'crypto',
  'node:fs/promises': 'fs-promises',
  'node:path': 'path',
  'node:timers/promises': 'timers-promises',
  'node:util': 'util',
}

config.watchFolders = [shared]
// Packages always come from this folder, also for the shared code.
config.resolver.nodeModulesPaths = [path.join(__dirname, 'node_modules')]
config.resolver.resolveRequest = (context, name, system) => {
  const own = NODE[name]
    ? path.join(platform, 'node', `${NODE[name]}.ts`)
    : name.startsWith('@platform/')
      ? path.join(platform, `${name.slice('@platform/'.length)}.ts`)
      : undefined
  if (own) return { type: 'sourceFile', filePath: own }
  const isShared = context.originModulePath.startsWith(shared + path.sep)
  const isPackage = !name.startsWith('.') && !name.startsWith('@shared/') && !path.isAbsolute(name)
  if (isShared && isPackage) {
    return context.resolveRequest(
      { ...context, originModulePath: path.join(__dirname, 'index.ts') },
      name,
      system,
    )
  }
  return context.resolveRequest(context, name, system)
}

module.exports = config
