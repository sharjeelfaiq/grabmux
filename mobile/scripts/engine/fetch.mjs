// Downloads one file named in engines.json and checks it. A wrong checksum stops the build.
//   node fetch.mjs <program> <target file> [processor]
import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'

const [name, target, abi] = process.argv.slice(2)
const engines = JSON.parse(await readFile(join(import.meta.dirname, '../../engines.json'), 'utf8'))
const [program, part] = name.split(':')
const entry = engines[program]
const { url, mirror, sha256 } =
  part === 'licence' ? entry.licenceFile : abi ? entry.files[abi] : entry

const sum = (data) => createHash('sha256').update(data).digest('hex')
if (existsSync(target) && sum(await readFile(target)) === sha256) process.exit(0)

async function download(address, tries = 5) {
  const response = await fetch(address).catch((error) => {
    if (tries === 1) throw error
    return null
  })
  if ((!response || response.status >= 500) && tries > 1) {
    // The server is busy or out of reach for a moment, or for some minutes: 5, 15, 45 and 135 seconds.
    await new Promise((done) => setTimeout(done, 5000 * 3 ** (5 - tries)))
    return download(address, tries - 1)
  }
  if (!response.ok) throw new Error(`${address} answered ${response.status}`)
  return Buffer.from(await response.arrayBuffer())
}
// The checksum is the same, wherever the file comes from.
const data = await download(url).catch((error) => {
  if (!mirror) throw error
  return download(mirror)
})
if (sum(data) !== sha256) throw new Error(`${url} has the checksum ${sum(data)}, not ${sha256}`)
await mkdir(dirname(target), { recursive: true })
await writeFile(`${target}.new`, data)
await rename(`${target}.new`, target)
console.log(`Fetched ${name} ${entry.version}`)
