import { appendFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { Crashes, crashText } from '@shared/backend/problems/crashes'

let folder: string
let file: string
beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'grabmux-crashes-'))
  file = join(folder, 'crashes.jsonl')
})
afterEach(() => rmSync(folder, { recursive: true, force: true }))

it('keeps the last ten, also from before, and names the newest first', async () => {
  const earlier = new Crashes(file, '1.7.0')
  await Promise.all([1, 2, 3, 4].map((i) => earlier.note('page', `Error ${i}.`)))
  const crashes = new Crashes(file, '1.8.0')
  await Promise.all([5, 6, 7, 8, 9, 10, 11, 12].map((i) => crashes.note('backend', `Error ${i}.`)))
  expect(await crashes.count()).toBe(10)
  const report = await crashes.report()
  expect(report).toMatch(/^Grabmux 1\.8\.0 on Windows, errors on this device: 10\n/)
  expect(report.match(/Error \d+/g)).toEqual(
    [12, 11, 10, 9, 8, 7, 6, 5, 4, 3].map((i) => `Error ${i}`),
  )
  expect(report).toMatch(/UTC, version 1\.7\.0, page\nError 4/)
})

it('reads what the Kotlin code of the phone has added, and leaves out what is damaged', async () => {
  const crashes = new Crashes(file, '1.8.0')
  await crashes.note('page', 'First')
  const native = { at: Date.now(), version: '1.8.0', where: 'system', text: 'java.lang.Error' }
  appendFileSync(file, `${JSON.stringify(native)}\n{"at":17`)
  expect(await crashes.report()).toMatch(/errors on this device: 2\n[^]*java\.lang\.Error[^]*First/)
  await crashes.note('page', 'Second')
  expect(readFileSync(file, 'utf8').trim().split('\n')).toHaveLength(3)
  writeFileSync(file, Buffer.from([0, 255, 3]))
  expect(await crashes.count()).toBe(0)
})

it('is no second error when it cannot be written', async () => {
  const crashes = new Crashes(join(folder, 'not-there', 'crashes.jsonl'), '1.8.0')
  await crashes.note('page', new Error('Gone'))
  expect(await crashes.count()).toBe(0)
})

it('leaves out links, names and folders, and keeps where it happened', () => {
  const error = new TypeError(
    'Cannot read "My holiday" of ‘Ann’s birthday’ at https://youtu.be/abc?si=1 in C:\\Users\\Ann Lee\\Videos\\Trip.mp4',
  )
  error.stack = `${String(error)}
    at async Downloads.run (file:///C:/Users/Ann%20Lee/AppData/out/main/index.js:12:34)
    at C:\\Users\\Ann Lee\\out\\main\\index.js:5:6
    at new Queue (app://grabmux/assets/index-Ab3.js:1:2345)
    at apply (native)
    at anonymous (address at index.android.bundle:1:98765)`
  const text = crashText(error)
  expect(text).not.toMatch(/holiday|Ann|birthday|youtu|Trip|Users|assets/)
  expect(text.split('\n')).toEqual([
    'TypeError: Cannot read ... of ... at ... in ...',
    '  Downloads.run index.js:12:34',
    '  index.js:5:6',
    '  new Queue index-Ab3.js:1:2345',
    '  anonymous index.android.bundle:1:98765',
  ])
})

it('says something about whatever was thrown', () => {
  expect(crashText("No 'Ann's birthday' here")).toBe('No ... here')
  expect(crashText(undefined)).toBe('undefined')
  expect(crashText("It wasn't there, and that's all")).toBe("It wasn't there, and that's all")
  expect(crashText('x'.repeat(5000))).toHaveLength(300)
})
