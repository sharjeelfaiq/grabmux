// Writes the files that describe a published Windows version to winget, into winget/ or the
// given folder. Takes the newest version unless another one is named. It sends nothing to Microsoft.
//   npm run winget
//   node scripts/winget.ts 1.4.1 <folder>
import { mkdir, readdir, rm, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { REPOSITORY, wingetFiles } from './winget-files.ts'

const [version, folder = join(import.meta.dirname, '../winget')] = process.argv.slice(2)
const release = version ? `tags/${version}` : 'latest'
const token = process.env['GH_TOKEN']
const response = await fetch(
  `https://api.github.com/repos/${new URL(REPOSITORY).pathname.slice(1)}/releases/${release}`,
  {
    headers: {
      Accept: 'application/vnd.github+json',
      'User-Agent': 'Grabmux',
      ...(token && { Authorization: `Bearer ${token}` }),
    },
  },
)
if (!response.ok) throw new Error(`GitHub answered ${response.status} for ${release}`)
const files = wingetFiles(await response.json())

const target = resolve(folder)
await mkdir(target, { recursive: true })
for (const name of await readdir(target)) {
  if (name.endsWith('.yaml')) await rm(join(target, name))
}
for (const [name, text] of Object.entries(files)) {
  await writeFile(join(target, name), text)
  console.log(join(target, name))
}
