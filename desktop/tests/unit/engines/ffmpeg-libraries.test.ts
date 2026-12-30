import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, expect, it } from 'vitest'
import engines from '../../../engines.json'
import {
  assertLibraryTexts,
  firstLineFor,
  readLibraryTexts,
  writeFfmpegLicences,
} from '../../../scripts/ffmpeg-libraries'

const BUILD = 'https://example.org/scripts-1.tar.gz'
const texts = {
  libraries: [
    {
      name: 'dav1d',
      licence: 'BSD-2-Clause',
      part: 'a.sh',
      flags: ['libdav1d'],
      files: ['COPYING'],
    },
    { name: 'Ogg', licence: 'BSD-3-Clause', part: 'b.sh', files: ['COPYING'] },
  ],
  text: `${firstLineFor(BUILD)}\n\ndav1d (BSD-2-Clause)\nOgg (BSD-3-Clause)\n\nThe text\n`,
}
const built = (...flags: string[]) =>
  `ffmpeg version 9\nconfiguration: --enable-version3 ${flags.join(' ')} --disable-libx264\n`
const root = join(import.meta.dirname, '../../..')
let vendor: string | undefined
afterEach(() => vendor && rmSync(vendor, { recursive: true, force: true }))

it('stops when FFmpeg has a new library without a text', () => {
  const check = (output: string, change = {}) =>
    assertLibraryTexts(output, BUILD, { ...texts, ...change })
  expect(() => check(built('--enable-libdav1d', '--enable-schannel'))).not.toThrow()
  expect(() => check(built('--enable-libdav1d', '--enable-libnew'))).toThrow(/FFmpeg: libnew$/)
  // It stands in the list, but nobody collected its text.
  const text = texts.text.replace('Ogg (', 'Egg (')
  expect(() => check(built(), { text })).toThrow(/FFmpeg: Ogg$/)
  expect(() => check('nothing')).toThrow('build settings')
})

it('stops when the texts belong to another build', () => {
  expect(() => assertLibraryTexts(built(), 'https://example.org/scripts-2.tar.gz', texts)).toThrow(
    'npm run ffmpeg-licences',
  )
})

it('puts the texts below the licence of FFmpeg', async () => {
  vendor = mkdtempSync(join(tmpdir(), 'grabmux-vendor-'))
  mkdirSync(join(vendor, 'ffmpeg'))
  writeFileSync(join(vendor, 'ffmpeg', 'LICENSE.txt'), 'Licence of FFmpeg\n\n')
  await writeFfmpegLicences(vendor, built('--enable-libdav1d'), BUILD, texts)
  const file = readFileSync(join(vendor, 'licences', 'ffmpeg.txt'), 'utf8')
  expect(file).toBe(`Licence of FFmpeg\n\n${texts.text}`)
})

it('has the texts for the FFmpeg of today, and names each library in the document', async () => {
  const real = await readLibraryTexts(root)
  expect(real.text).toContain(firstLineFor(engines.ffmpeg.buildScripts))
  const document = readFileSync(join(root, '../docs/licences.md'), 'utf8')
  const rows = [...document.matchAll(/^\| (.+?) +\| (.+?) +\|$/gm)].map(
    ([, name, licence]) => `${name}: ${licence}`,
  )
  expect(rows).toEqual(
    expect.arrayContaining(real.libraries.map(({ name, licence }) => `${name}: ${licence}`)),
  )
})
