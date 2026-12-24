// Makes dist/test-kit-1.1, a folder for a USB stick. It installs version 1.0 and this one
// on a PC that has no developer tools, and tests them.
// Run `npm run test-kit -- <installer of version 1.0>`.
import { execFileSync } from 'node:child_process'
import {
  copyFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { join } from 'node:path'
import { build } from 'vite'

const VERSION = '1.1.0'

export async function main(root: string, [oldInstaller = '']: readonly string[]): Promise<void> {
  if (!existsSync(oldInstaller)) throw new Error('Name the installer of version 1.0.')
  execFileSync('npm', ['run', 'installer', '--', `-c.extraMetadata.version=${VERSION}`], {
    cwd: root,
    shell: true,
    stdio: 'inherit',
  })
  const kit = join(root, 'dist', 'test-kit-1.1')
  rmSync(kit, { recursive: true, force: true })
  mkdirSync(kit, { recursive: true })
  await build({
    configFile: false,
    logLevel: 'warn',
    resolve: {
      alias: { '@shared': join(root, '../shared/src'), '@playwright/test': 'playwright-core' },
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
  copyFileSync(oldInstaller, join(program, 'old.exe'))
  copyFileSync(join(root, 'dist', `Grabmux-Setup-${VERSION}.exe`), join(program, 'new.exe'))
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
