import { join } from 'node:path'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: { alias: { '@shared': join(import.meta.dirname, 'src') } },
  test: { include: ['tests/**/*.test.ts'] },
})
