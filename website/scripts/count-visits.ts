/**
 * Switches counting on or off: npm run count-visits -- G-XXXXXXXXXX, or: npm run count-visits -- off
 * It writes the ID and the day, and the addresses that vercel.json allows. See docs/website.md.
 */
import { readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { allowVisits, type Hosting } from '../src/lib/visits.ts'

const website = path.join(import.meta.dirname, '..')
const wish = process.argv[2] ?? ''
if (wish !== 'off' && !/^G-[A-Z0-9]{8,12}$/.test(wish)) {
  throw new Error('Name the measurement ID, which begins with G-, or write "off"')
}
const isOn = wish !== 'off'
const today = new Date().toISOString().slice(0, 10)
const [id, since] = (isOn ? [wish, today] : [null, null]).map((fact) => JSON.stringify(fact))
const visits = path.join(website, 'src/content/visits.json')
await writeFile(visits, `{ "id": ${id}, "since": ${since} }\n`)
const file = path.join(website, 'vercel.json')
const hosting = JSON.parse(await readFile(file, 'utf8')) as Hosting
await writeFile(file, `${JSON.stringify(allowVisits(hosting, isOn), null, 2)}\n`)
console.log(isOn ? `Visits will be counted with ${wish}` : 'No visit will be counted')
