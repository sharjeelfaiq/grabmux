import {
  createHash,
  createPrivateKey,
  createPublicKey,
  generateKeyPairSync,
  sign,
  type KeyObject,
} from 'node:crypto'
import { isSigned, signedText, type UpdateKeys } from '../src/main/app/update-signature'

/** A new key as text that is locked with the password, and the part that everyone may know. */
export function makeKey(password: string): { locked: string; known: string } {
  const { privateKey, publicKey } = generateKeyPairSync('ed25519')
  return {
    locked: privateKey
      .export({ type: 'pkcs8', format: 'pem', cipher: 'aes-256-cbc', passphrase: password })
      .toString(),
    known: textOf(publicKey),
  }
}

const textOf = (key: KeyObject) => key.export({ type: 'spki', format: 'der' }).toString('base64')

/** Null with a wrong password. A key without a password is refused, because it lies open. */
export function openKey(locked: string, password: string): KeyObject | null {
  if (!locked.includes('BEGIN ENCRYPTED PRIVATE KEY')) throw new Error('This key has no password')
  try {
    return createPrivateKey({ key: locked, passphrase: password })
  } catch {
    return null
  }
}

const LINE = 'grabmuxSignature'
const valueOf = (description: string, name: string) =>
  new RegExp(`^${name}: ['"]?([^'"\\r\\n]+)['"]?\\r?$`, 'm').exec(description)?.[1]

/** What latest.yml says. The installer has to be the file that it describes. */
export function readDescription(description: string, installer: Buffer) {
  const [version, sha512] = [valueOf(description, 'version'), valueOf(description, 'sha512')]
  if (!version || !sha512) throw new Error('latest.yml has no version or no checksum')
  if (createHash('sha512').update(installer).digest('base64') !== sha512) {
    throw new Error('The installer is not the one that latest.yml describes')
  }
  return { version, sha512, grabmuxSignature: valueOf(description, LINE) }
}

/** The same latest.yml with the signature. The app has to know the key already. */
export function signDescription(
  description: string,
  installer: Buffer,
  key: KeyObject,
  keys: UpdateKeys,
): string {
  if (!Object.values(keys).includes(textOf(createPublicKey(key)))) {
    throw new Error('Grabmux does not know this key. update-keys.json has the two that it knows')
  }
  const offered = readDescription(description, installer)
  const grabmuxSignature = sign(null, signedText(offered), key).toString('base64')
  if (!isSigned({ ...offered, grabmuxSignature }, keys)) throw new Error('The signature is wrong')
  const others = description.split(/\r?\n/).filter((line) => line && !line.startsWith(`${LINE}:`))
  return [...others, `${LINE}: ${grabmuxSignature}`, ''].join('\n')
}

/** SHA256SUMS.txt with the new checksum of one file. */
export function changeSum(sums: string, name: string, data: string): string {
  const sum = createHash('sha256').update(data).digest('hex')
  let changed = 0
  const lines = sums.split('\n').map((line) => {
    if (!line.endsWith(`  ${name}`)) return line
    changed++
    return `${sum}  ${name}`
  })
  if (changed !== 1) throw new Error(`SHA256SUMS.txt does not have ${name} once`)
  return lines.join('\n')
}
