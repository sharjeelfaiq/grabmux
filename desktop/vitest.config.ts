import { resolve } from 'node:path'
import { defineConfig } from 'vitest/config'

const resolveAlias = {
  alias: {
    '@shared': resolve(import.meta.dirname, '../shared/src'),
    '@platform': resolve(import.meta.dirname, 'src/main/platform'),
  },
  dedupe: ['zod', 'zustand'],
}

export default defineConfig({
  test: {
    projects: [
      {
        resolve: {
          ...resolveAlias,
          alias: { ...resolveAlias.alias, '@': resolve(import.meta.dirname, 'src/renderer/src') },
        },
        test: { name: 'unit', include: ['tests/unit/**/*.test.{ts,tsx}'] },
      },
      {
        // Runs the real yt-dlp and FFmpeg from vendor/ against a local web server.
        resolve: resolveAlias,
        test: {
          name: 'engine',
          include: ['tests/engine/**/*.test.ts'],
          testTimeout: 60_000,
          hookTimeout: 60_000,
          // Every test starts several large programs, and GitHub's computers have only four cores.
          maxWorkers: 4,
          maxConcurrency: 3,
        },
      },
    ],
  },
})
