import { resolve } from 'node:path'

// Shows the phone screens in a browser with sample data, to look at them without a phone.
const here = import.meta.dirname
const root = resolve(here, '../..')
const at = (path) => resolve(root, path)

export default {
  root: here,
  define: {
    // React Native's own name for it.
    global: 'globalThis',
    __DEV__: 'true',
    'process.env.NODE_ENV': '"development"',
    'process.env.EXPO_OS': '"web"',
  },
  resolve: {
    extensions: ['.web.tsx', '.web.ts', '.web.js', '.tsx', '.ts', '.js', '.json'],
    dedupe: ['react', 'react-dom', 'zod', 'zustand'],
    alias: [
      { find: '@react-native/assets-registry/registry', replacement: at('tests/preview/expo.ts') },
      {
        find: /^.*\/modules\/grabmux-engine(\/listening)?$/,
        replacement: at('tests/preview/engine.ts'),
      },
      { find: /^expo-(system-ui|status-bar|clipboard)$/, replacement: at('tests/preview/expo.ts') },
      { find: /^expo(-video)?$/, replacement: at('tests/preview/video.ts') },
      { find: /^react-native$/, replacement: at('tests/preview/react-native.ts') },
      { find: '@shared', replacement: at('../shared/src') },
      { find: '@platform', replacement: at('src/platform') },
      { find: '@', replacement: at('src') },
      { find: 'zod', replacement: at('node_modules/zod') },
      { find: 'zustand', replacement: at('node_modules/zustand') },
    ],
  },
  build: { outDir: '/tmp/grabmux-preview', emptyOutDir: true, minify: false },
  base: './',
}
