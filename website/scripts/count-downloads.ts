/**
 * Writes the downloads of today into the record, in the given folder. Stops with an error, and
 * changes nothing, if GitHub does not say all numbers.
 *   gh api "repos/<owner>/<project>/releases?per_page=100" | node scripts/count-downloads.ts <folder>
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { text } from 'node:stream/consumers'
import {
  addCount,
  countDownloads,
  readmePicture,
  recordPage,
  totalOf,
  type Count,
  type CountedRelease,
} from '../src/lib/downloads.ts'

const folder = process.argv[2]
if (!folder) throw new Error('Name the folder of the record')
const counts = countDownloads(JSON.parse(await text(process.stdin)) as CountedRelease[])
if (!counts) throw new Error('GitHub did not say how often each file was downloaded')

const file = path.join(folder, 'downloads.json')
const before = existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as Count[]) : []
const history = addCount(before, { date: new Date().toISOString().slice(0, 10), counts })
writeFileSync(file, `${JSON.stringify(history, null, 2)}\n`)
writeFileSync(path.join(folder, 'README.md'), recordPage(history))
writeFileSync(path.join(folder, 'total.svg'), readmePicture(totalOf(counts)))
console.log(`${totalOf(counts)} downloads until today`)
