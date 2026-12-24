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
const { url, sha256 } = part === 'licence' ? entry.licenceFile : abi ? entry.files[abi] : entry

const sum = (data) => createHash('sha256').update(data).digest('hex')
if (existsSync(target) && sum(await readFile(target)) === sha256) process.exit(0)

const response = await fetch(url)
if (!response.ok) throw new Error(`${url} answered ${response.status}`)
const data = Buffer.from(await response.arrayBuffer())
if (sum(data) !== sha256) throw new Error(`${url} has the checksum ${sum(data)}, not ${sha256}`)
await mkdir(dirname(target), { recursive: true })
await writeFile(`${target}.new`, data)
await rename(`${target}.new`, target)
console.log(`Fetched ${name} ${entry.version}`)
