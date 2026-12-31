import { resolve } from 'node:path'

// Shows the phone screens in a browser with sample data, to look at them without a phone.
const here = import.meta.dirname
const root = resolve(here, '../..')
const at = (path) => resolve(root, path)
// The files for browsers come first.
const extensions = ['.web.tsx', '.web.ts', '.web.js', '.tsx', '.ts', '.js', '.json']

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
    extensions,
    dedupe: ['react', 'react-dom', 'zod', 'zustand'],
    alias: [
      { find: '@react-native/assets-registry/registry', replacement: at('tests/preview/expo.ts') },
      {
        find: /^.*\/modules\/grabmux-engine(\/listening)?$/,
        replacement: at('tests/preview/engine.ts'),
      },
      {
        find: /^.*\/modules\/grabmux-button$/,
        replacement: at('tests/native/button.ts'),
      },
      {
        find: /^.*\/modules\/grabmux-engine\/steady-swipe$/,
        replacement: at('tests/native/steady-swipe.ts'),
      },
      {
        find: /^.*\/modules\/grabmux-engine\/changing-shape$/,
        replacement: at('tests/native/changing-shape.tsx'),
      },
      {
        find: /^.*\/modules\/grabmux-engine\/swipe-away$/,
        replacement: at('tests/native/swipe-away.ts'),
      },
      { find: /^expo-(system-ui|status-bar|clipboard)$/, replacement: at('tests/preview/expo.ts') },
      { find: /^expo(-video)?$/, replacement: at('tests/preview/video.ts') },
      { find: /^react-native$/, replacement: at('tests/preview/react-native.ts') },
      // As metro.config.js does it on the phone.
      { find: /^node:fs\/promises$/, replacement: at('src/platform/node/fs-promises.ts') },
      { find: /^node:timers\/promises$/, replacement: at('src/platform/node/timers-promises.ts') },
      { find: /^node:(crypto|path|util)$/, replacement: at('src/platform/node/$1.ts') },
      { find: '@shared', replacement: at('../shared/src') },
      { find: '@platform', replacement: at('src/platform') },
      { find: '@', replacement: at('src') },
      { find: 'zod', replacement: at('node_modules/zod') },
      { find: 'zustand', replacement: at('node_modules/zustand') },
    ],
  },
  // The live server bundles the packages by itself, and does not use the endings above for them.
  optimizeDeps: { rolldownOptions: { resolve: { extensions } } },
  build: { outDir: '/tmp/grabmux-preview', emptyOutDir: true, minify: false },
  base: './',
}
