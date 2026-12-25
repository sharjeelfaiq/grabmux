import { resolve } from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'electron-vite'
import { licences } from './scripts/licences'

const shared = resolve(import.meta.dirname, '../shared/src')

const licencesFor = licences(import.meta.dirname)

export default defineConfig({
  main: {
    plugins: [licencesFor('main')],
    resolve: {
      alias: {
        '@shared': shared,
        '@platform': resolve(import.meta.dirname, 'src/main/platform'),
      },
      dedupe: ['zod', 'zustand'],
    },
  },
  preload: {
    plugins: [licencesFor('preload')],
    resolve: { alias: { '@shared': shared }, dedupe: ['zod', 'zustand'] },
    build: {
      // A sandboxed preload script must be one CommonJS file.
      rollupOptions: { output: { format: 'cjs', entryFileNames: '[name].cjs' } },
    },
  },
  renderer: {
    resolve: {
      alias: { '@shared': shared, '@': resolve(import.meta.dirname, 'src/renderer/src') },
      dedupe: ['zod', 'zustand'],
    },
    // The shared code is outside the folder of the desktop app.
    server: { fs: { allow: [resolve(import.meta.dirname, '..')] } },
    plugins: [react(), tailwindcss(), licencesFor('renderer')],
  },
})
