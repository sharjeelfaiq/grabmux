// Development only: downloads one video without the window. See GM-014.
import { join } from 'node:path'
import { runnerImport } from 'vite'

const root = join(import.meta.dirname, '..')
const { module } = await runnerImport(join(import.meta.dirname, 'try-download.ts'), {
  configFile: false,
  resolve: { alias: { '@shared': join(root, 'src/shared') } },
})
await module.main(root, process.argv.slice(2))
