import { generateKeyPairSync, sign, type KeyObject } from 'node:crypto'
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { UncheckedUpdate } from '@shared/backend/app/app-updates'
import updateKeys from '../../../update-keys.json' with { type: 'json' }
import {
  downloadChecked,
  isNewer,
  sha512,
  signedText,
  type OfferedUpdate,
  type UpdateKeys,
} from '../../../src/main/app/update-signature'

const pair = () => {
  const { publicKey, privateKey } = generateKeyPairSync('ed25519')
  return {
    key: privateKey,
    text: publicKey.export({ type: 'spki', format: 'der' }).toString('base64'),
  }
}
const [first, spare, stranger] = [pair(), pair(), pair()]
const keys: UpdateKeys = { first: first.text, spare: spare.text }

let folder: string
let file: string
let offered: OfferedUpdate
beforeEach(async () => {
  folder = mkdtempSync(join(tmpdir(), 'grabmux-update-'))
  file = join(folder, 'Grabmux-Setup-1.7.0.exe')
  writeFileSync(file, 'the installer')
  offered = { version: '1.7.0', sha512: await sha512(file) }
})
afterEach(() => rmSync(folder, { recursive: true, force: true }))

const signWith = (key: KeyObject, update = offered) =>
  sign(null, signedText(update), key).toString('base64')
const download = vi.fn(() => Promise.resolve([file]))
const get = (changes: Partial<OfferedUpdate>, installed = '1.6.0', known = keys) =>
  downloadChecked({ ...offered, ...changes }, download, { installed, keys: known })
beforeEach(() => download.mockClear())

it('takes an update with the signature of either key', async () => {
  await get({ grabmuxSignature: signWith(first.key) })
  await get({ grabmuxSignature: signWith(spare.key) })
  expect(existsSync(file)).toBe(true)
})

it('downloads nothing without the right signature', async () => {
  const refused = [
    {},
    { grabmuxSignature: '' },
    { grabmuxSignature: 7 },
    { grabmuxSignature: signWith(stranger.key) },
    // A real signature, but of another version or another file.
    { grabmuxSignature: signWith(first.key), version: '1.8.0' },
    { grabmuxSignature: signWith(first.key), sha512: 'x' },
  ]
  for (const changes of refused) await expect(get(changes)).rejects.toThrow(UncheckedUpdate)
  expect(download).not.toHaveBeenCalled()
})

it('deletes a file that is not the signed one', async () => {
  const grabmuxSignature = signWith(first.key)
  writeFileSync(file, 'something else')
  await expect(get({ grabmuxSignature })).rejects.toThrow(UncheckedUpdate)
  expect(existsSync(file)).toBe(false)
})

it('never goes back, also not with a real signature', async () => {
  const grabmuxSignature = signWith(first.key)
  for (const installed of ['1.7.0', '1.7.1', '2.0.0', '1.10.0']) {
    await expect(get({ grabmuxSignature }, installed)).rejects.toThrow(UncheckedUpdate)
  }
  expect(isNewer('1.10.0', '1.9.9')).toBe(true)
  expect(isNewer('1.7.0-beta', '1.6.0')).toBe(false)
})

it('needs no signature until the owner has made the keys, but the right file', async () => {
  const none = { first: '', spare: '' }
  await get({}, '1.6.0', none)
  writeFileSync(file, 'something else')
  await expect(get({}, '1.6.0', none)).rejects.toThrow(UncheckedUpdate)
})

it('knows both keys or none, so that a lost one can be replaced', () => {
  const known = Object.values(updateKeys).filter((key) => key !== '')
  expect([0, 2]).toContain(known.length)
  expect(new Set(known).size).toBe(known.length)
  for (const key of known) expect(Buffer.from(key, 'base64')).toHaveLength(44)
})
