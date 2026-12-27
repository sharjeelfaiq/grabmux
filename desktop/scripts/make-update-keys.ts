// Makes the two keys that sign the Windows versions. Only the owner runs this, once, on their own
// PC. docs/windows-updates.md explains each step.
//   npm run make-update-keys
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import updateKeys from '../update-keys.json' with { type: 'json' }
import { askPassword } from './ask-password'
import { makeKey } from './update-keys'

const SHORTEST = 12

async function newPassword(name: string): Promise<string> {
  const password = await askPassword(`Password for the ${name} key: `)
  if (password.length < SHORTEST) throw new Error(`Use at least ${SHORTEST} characters`)
  if ((await askPassword('The same again: ')) !== password) throw new Error('These two differ')
  return password
}

function isInRepository(folder: string): boolean {
  try {
    execFileSync('git', ['-C', folder, 'rev-parse'], { stdio: 'ignore' })
    return true
  } catch {
    return false
  }
}

export async function main(
  root: string,
  [folder = join(homedir(), 'grabmux-update-keys')]: string[],
) {
  if (Object.values(updateKeys).some((key) => key !== '')) {
    throw new Error('Grabmux knows its keys already. Installed copies accept only those')
  }
  if (isInRepository(dirname(folder))) {
    throw new Error('This folder is inside a Git repository, where a key could be uploaded')
  }
  if (existsSync(folder)) throw new Error(`There is something already: ${folder}`)
  console.log(`Choose a password for each key, with at least ${SHORTEST} characters.`)
  console.log('Nothing shows while you type.')
  const first = makeKey(await newPassword('first'))
  const spare = makeKey(await newPassword('spare'))
  mkdirSync(folder, { recursive: true })
  writeFileSync(join(folder, 'first.pem'), first.locked, { flag: 'wx', mode: 0o600 })
  writeFileSync(join(folder, 'spare.pem'), spare.locked, { flag: 'wx', mode: 0o600 })
  const known = { first: first.known, spare: spare.known }
  writeFileSync(join(root, 'update-keys.json'), `${JSON.stringify(known, null, 2)}\n`)
  console.log(`
The keys are in ${folder}
  first.pem  signs each version. Copy it to two safe places
  spare.pem  only for the day when the first one is lost or stolen. Keep it somewhere else, and
             delete it here
update-keys.json has the parts that are not secret. It belongs in the repository.`)
}
