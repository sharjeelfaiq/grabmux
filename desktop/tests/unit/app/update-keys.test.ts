import { createHash, randomBytes } from 'node:crypto'
import { expect, it } from 'vitest'
import {
  changeSum,
  makeKey,
  openKey,
  readDescription,
  signDescription,
} from '../../../scripts/update-keys'
import { isSigned } from '../../../src/main/app/update-signature'
import { describeVersion } from '../../update-server'

const PASSWORD = 'only for this test'
const [first, spare, stranger] = [makeKey(PASSWORD), makeKey(PASSWORD), makeKey(PASSWORD)]
const keys = { first: first.known, spare: spare.known }
const installer = randomBytes(1000)
const description = describeVersion('1.7.0', 'Grabmux-Setup-1.7.0.exe', installer).toString()

it('writes a key only with its password, which opens it again', () => {
  expect(first.locked).toContain('BEGIN ENCRYPTED PRIVATE KEY')
  expect(openKey(first.locked, 'something else')).toBeNull()
  const open = openKey(first.locked, PASSWORD)!
  const bare = open.export({ type: 'pkcs8', format: 'pem' }).toString()
  expect(() => openKey(bare, PASSWORD)).toThrow('no password')
})

it('adds a signature that the app accepts, also a second time', () => {
  let signed = description
  for (const { locked } of [first, spare]) {
    signed = signDescription(signed, installer, openKey(locked, PASSWORD)!, keys)
    const read = readDescription(signed, installer)
    expect(read.version).toBe('1.7.0')
    expect(isSigned(read, keys)).toBe(true)
  }
  expect(signed.match(/grabmuxSignature/g)).toHaveLength(1)
  // Everything that electron-updater needs is still there.
  expect(signed.startsWith(description.trimEnd())).toBe(true)
})

it('signs no other file, and not with a key that the app does not know', () => {
  const open = openKey(first.locked, PASSWORD)!
  expect(() => signDescription(description, randomBytes(1000), open, keys)).toThrow('not the one')
  const other = openKey(stranger.locked, PASSWORD)!
  expect(() => signDescription(description, installer, other, keys)).toThrow('does not know')
})

it('changes the checksum of latest.yml only', () => {
  const sums = `aa  Grabmux-Setup-1.7.0.exe\nbb  latest.yml\ncc  licences.zip\n`
  const sum = createHash('sha256').update('new').digest('hex')
  expect(changeSum(sums, 'latest.yml', 'new')).toBe(sums.replace('bb', sum))
  expect(() => changeSum(sums, 'other.yml', 'new')).toThrow('once')
})
