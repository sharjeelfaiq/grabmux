const path = require('node:path')
const { getDefaultConfig } = require('expo/metro-config')

const config = getDefaultConfig(__dirname)
const shared = path.join(__dirname, '../shared/src')

config.watchFolders = [shared]
// Packages always come from this folder, also for the shared code.
config.resolver.disableHierarchicalLookup = false
config.resolver.nodeModulesPaths = [path.join(__dirname, 'node_modules')]
config.resolver.resolveRequest = (context, name, platform) => {
  const isShared = context.originModulePath.startsWith(shared + path.sep)
  const isPackage = !name.startsWith('.') && !name.startsWith('@shared/') && !path.isAbsolute(name)
  if (isShared && isPackage) {
    return context.resolveRequest(
      { ...context, originModulePath: path.join(__dirname, 'index.ts') },
      name,
      platform,
    )
  }
  return context.resolveRequest(context, name, platform)
}

module.exports = config
