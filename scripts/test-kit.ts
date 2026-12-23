// Makes dist/test-kit, a folder for a USB stick. It tests the installed Grabmux on a PC
// that has no developer tools. Run `npm run test-kit`.
import { copyFileSync, cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { build } from 'vite'

export async function main(root: string): Promise<void> {
  const kit = join(root, 'dist', 'test-kit')
  rmSync(kit, { recursive: true, force: true })
  mkdirSync(kit, { recursive: true })
  const { version } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as {
    version: string
  }
  await build({
    configFile: false,
    logLevel: 'warn',
    resolve: {
      alias: { '@shared': join(root, 'src/shared'), '@playwright/test': 'playwright-core' },
    },
    ssr: { noExternal: true, external: ['playwright-core'] },
    build: {
      ssr: join(import.meta.dirname, 'acceptance.ts'),
      outDir: join(kit, 'program'),
      rolldownOptions: { output: { entryFileNames: 'test.mjs' } },
    },
  })
  const program = join(kit, 'program')
  cpSync(
    join(root, 'node_modules/playwright-core'),
    join(program, 'node_modules/playwright-core'),
    {
      recursive: true,
    },
  )
  copyFileSync(process.execPath, join(program, 'node.exe'))
  const installer = `Grabmux-Setup-${version}.exe`
  copyFileSync(join(root, 'dist', installer), join(kit, installer))
  const start = [
    '@echo off',
    'title Grabmux test',
    '"%~dp0program\\node.exe" "%~dp0program\\test.mjs"',
  ]
  writeFileSync(join(kit, 'Start test.cmd'), [...start, 'pause', ''].join('\r\n'))
  const steps = readFileSync(join(import.meta.dirname, 'test-kit', 'STEPS.txt'), 'utf8')
  writeFileSync(join(kit, 'STEPS.txt'), steps.replace(/\r?\n/g, '\r\n'))
  console.log(`Copy this folder to a USB stick: ${kit}`)
}
