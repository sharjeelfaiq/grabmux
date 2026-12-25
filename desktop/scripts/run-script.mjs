// Development only: runs a script that uses the app's own code.
//   node scripts/run-script.mjs <script> [options]
import { join } from 'node:path'
import { runnerImport } from 'vite'

const root = join(import.meta.dirname, '..')
const [script, ...args] = process.argv.slice(2)
const { module } = await runnerImport(join(import.meta.dirname, script), {
  configFile: false,
  resolve: {
    alias: {
      '@shared': join(root, '../shared/src'),
      '@platform': join(root, 'src/main/platform'),
    },
    dedupe: ['zod', 'zustand'],
  },
})
await module.main(root, args)
