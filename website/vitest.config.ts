import path from 'node:path'
import { defineConfig } from 'vitest/config'

const here = import.meta.dirname
export default defineConfig({
  resolve: {
    alias: {
      '@app': path.join(here, '../desktop/src/shared'),
      '@': path.join(here, 'src'),
      zod: path.join(here, 'node_modules/zod'),
    },
  },
  test: { include: ['tests/*.test.ts', 'tests/*.test.tsx'] },
})
