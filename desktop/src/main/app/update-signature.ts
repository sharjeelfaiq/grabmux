import { createHash, createPublicKey, verify } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { rm } from 'node:fs/promises'
import { UncheckedUpdate } from '@shared/backend/app/app-updates'

/** The two public keys of the owner, see docs/windows-updates.md. Empty until they are made. */
export type UpdateKeys = Record<'first' | 'spare', string>

/** What latest.yml says about a version. The signature is added by scripts/sign-release.ts. */
export interface OfferedUpdate {
  version: string
  sha512: string
  grabmuxSignature?: unknown
}

/** The bytes that the owner signs. Whoever changes the number or the file needs a new signature. */
export const signedText = ({ version, sha512 }: OfferedUpdate): Buffer =>
  Buffer.from(`Grabmux for Windows\nversion ${version}\nsha512 ${sha512}\n`)

export function isSigned(offered: OfferedUpdate, keys: UpdateKeys): boolean {
  const { grabmuxSignature: signature } = offered
  if (typeof signature !== 'string') return false
  return Object.values(keys)
    .filter((key) => key !== '')
    .some((key) => {
      const der = Buffer.from(key, 'base64')
      const publicKey = createPublicKey({ key: der, format: 'der', type: 'spki' })
      return verify(null, signedText(offered), publicKey, Buffer.from(signature, 'base64'))
    })
}

const numbers = (version: string) => /^(\d+)\.(\d+)\.(\d+)$/.exec(version)?.slice(1).map(Number)

/** Numbers like 1.6.0 only. Anything else is not newer. */
export function isNewer(version: string, installed: string): boolean {
  const [a, b] = [numbers(version), numbers(installed)]
  if (!a || !b) return false
  const at = a.findIndex((number, index) => number !== b[index])
  return at >= 0 && a[at]! > b[at]!
}

export async function sha512(file: string): Promise<string> {
  const hash = createHash('sha512')
  for await (const piece of createReadStream(file)) hash.update(piece as Buffer)
  return hash.digest('base64')
}

/**
 * Lets only an update of the owner through. GitHub's page says what a file should be, but whoever
 * could change that page could change both. Nobody there has the key.
 */
export async function downloadChecked(
  offered: OfferedUpdate,
  download: () => Promise<string[]>,
  { installed, keys }: { installed: string; keys: UpdateKeys },
): Promise<void> {
  const hasKeys = Object.values(keys).some((key) => key !== '')
  if (!isNewer(offered.version, installed)) throw new UncheckedUpdate()
  if (hasKeys && !isSigned(offered, keys)) throw new UncheckedUpdate()
  const [file] = await download()
  if (file === undefined) throw new Error('There is no file')
  if ((await sha512(file)) === offered.sha512) return
  await rm(file, { force: true })
  throw new UncheckedUpdate()
}
