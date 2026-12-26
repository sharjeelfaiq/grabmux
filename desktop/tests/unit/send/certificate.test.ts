import { createPrivateKey, X509Certificate } from 'node:crypto'
import { expect, test } from 'vitest'
import { fingerprintOf, loadIdentity, newIdentity } from '../../../src/main/send/certificate'

/** Files as Windows would keep them, without its encryption. */
function memory(files: Record<string, string> = {}) {
  const secrets = {
    read: (file: string) =>
      file in files ? Promise.resolve(files[file]!) : Promise.reject(new Error('ENOENT')),
    write: (file: string, text: string) => Promise.resolve(void (files[file] = text)),
  }
  return { files, secrets }
}

test('makes a certificate that other programs can read and check', () => {
  // The numbers in it have other lengths each time.
  for (let i = 0; i < 50; i++) {
    const { key, cert } = newIdentity()
    const read = new X509Certificate(cert)
    expect(read.verify(read.publicKey)).toBe(true)
    expect(read.checkPrivateKey(createPrivateKey(key))).toBe(true)
    expect(read.publicKey.asymmetricKeyDetails).toMatchObject({ namedCurve: 'prime256v1' })
    expect(read.subject).toBe('CN=Grabmux')
    expect(read.issuer).toBe(read.subject)
    expect(new Date(read.validFrom).getUTCFullYear()).toBe(2026)
    expect(new Date(read.validTo).getUTCFullYear()).toBe(9999)
  }
})

test('says nothing about the PC or its user, and is different on every PC', () => {
  const [one, other] = [newIdentity(), newIdentity()].map(({ cert }) => new X509Certificate(cert))
  expect(fingerprintOf(one!.raw)).toMatch(/^[0-9a-f]{64}$/)
  expect(fingerprintOf(one!.raw)).not.toBe(fingerprintOf(other!.raw))
  expect(one!.serialNumber).not.toBe(other!.serialNumber)
  expect(one!.subjectAltName).toBeUndefined()
})

test('stays the same after a restart, and is made again when its file is broken', async () => {
  const { files, secrets } = memory()
  const first = await loadIdentity(secrets, 'sending.bin')
  expect(await loadIdentity(secrets, 'sending.bin')).toEqual(first)
  files['sending.bin'] = '{"key":1}'
  const second = await loadIdentity(secrets, 'sending.bin')
  expect(second.key).not.toBe(first.key)
  expect(await loadIdentity(secrets, 'sending.bin')).toEqual(second)
})
