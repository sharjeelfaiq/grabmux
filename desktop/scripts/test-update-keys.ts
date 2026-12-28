// Only for the tests of the installer on GitHub: gives this build keys of its own, and later signs
// what it made. The keys of the owner are never there. Never use it for a version that is published.
//   node scripts/run-script.mjs test-update-keys.ts make
//   node scripts/run-script.mjs test-update-keys.ts sign 0.1.1
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { makeKey, openKey, signDescription } from './update-keys'
import type { UpdateKeys } from '../src/main/app/update-signature'

const PASSWORD = 'for the tests'

export function main(root: string, [step, version]: string[]) {
  if (!process.env['CI'])
    throw new Error('This changes update-keys.json, so it runs only on GitHub')
  const [known, secret] = [join(root, 'update-keys.json'), join(root, 'dist-test-key.pem')]
  if (step === 'make') {
    const [first, spare] = [makeKey(PASSWORD), makeKey(PASSWORD)]
    writeFileSync(known, JSON.stringify({ first: first.known, spare: spare.known }))
    writeFileSync(secret, first.locked)
    return
  }
  const description = join(root, 'dist', 'latest.yml')
  const signed = signDescription(
    readFileSync(description, 'utf8'),
    readFileSync(join(root, 'dist', `Grabmux-Setup-${version}.exe`)),
    openKey(readFileSync(secret, 'utf8'), PASSWORD)!,
    JSON.parse(readFileSync(known, 'utf8')) as UpdateKeys,
  )
  writeFileSync(description, signed)
}
