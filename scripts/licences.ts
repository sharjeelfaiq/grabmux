import { copyFileSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Plugin } from 'vite'

const SHADCN = `MIT License

Copyright (c) 2023 shadcn

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.`

/** Part of every build, although no module of theirs is listed. */
const ALWAYS = ['electron', 'tailwindcss', 'vite']

/** Names the npm package that a bundled file belongs to. */
export function packageOf(file: string): string | undefined {
  const path = file.replaceAll('\\', '/')
  const start = path.lastIndexOf('/node_modules/')
  if (start < 0) return undefined
  return /^(@[^/]+\/[^/]+|[^/]+)/.exec(path.slice(start + '/node_modules/'.length))?.[1]
}

/** The packages that are installed with the app instead of being bundled. */
function installedPackages(root: string): string[] {
  const lock = JSON.parse(readFileSync(join(root, 'package-lock.json'), 'utf8')) as {
    packages: Record<string, { dev?: boolean; optional?: boolean }>
  }
  return Object.entries(lock.packages)
    .filter(([path, { dev, optional }]) => path && !dev && !optional)
    .map(([path]) => packageOf(`/${path}`)!)
}

/** One text with the licence of every package. Stops the build if one is missing. */
export function packageNotices(root: string, bundled: Iterable<string>): string {
  const names = [...new Set([...bundled, ...installedPackages(root), ...ALWAYS])].sort()
  const notices = names.map((name) => {
    const folder = join(root, 'node_modules', name)
    const { version, license } = JSON.parse(readFileSync(join(folder, 'package.json'), 'utf8')) as {
      version: string
      license?: string
    }
    const file = readdirSync(folder).find((entry) => /^licen[cs]e(\.|$)/i.test(entry))
    if (!file) throw new Error(`${name} has no licence text, so it cannot be shipped`)
    return notice(`${name} ${version}`, license, readFileSync(join(folder, file), 'utf8'))
  })
  return [
    'Grabmux includes these open source packages.',
    ...notices,
    notice('Parts of shadcn/ui', 'MIT', SHADCN),
  ].join('\n\n')
}

const notice = (title: string, licence: string | undefined, text: string) =>
  `${'='.repeat(78)}\n${title}${licence ? ` (${licence})` : ''}\n${'='.repeat(78)}\n\n${text.trim()}\n`

/**
 * Notes which packages end up in the app and writes out/licences. The window is
 * built last, so the files are written then.
 */
export function licences(root: string) {
  const bundled = new Set<string>()
  return (part: 'main' | 'preload' | 'renderer'): Plugin => ({
    name: 'grabmux-licences',
    generateBundle() {
      for (const id of this.getModuleIds()) {
        const name = packageOf(id)
        if (name) bundled.add(name)
      }
    },
    closeBundle() {
      if (part !== 'renderer') return
      const folder = join(root, 'out', 'licences')
      mkdirSync(folder, { recursive: true })
      writeFileSync(join(folder, 'packages.txt'), packageNotices(root, bundled))
      copyFileSync(join(root, 'LICENSE'), join(folder, 'grabmux.txt'))
    },
  })
}
