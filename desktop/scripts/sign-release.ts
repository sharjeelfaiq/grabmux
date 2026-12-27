// Signs the draft of a Windows version on the owner's PC, before it is published. See
// docs/windows-updates.md.
//   npm run sign-release -- 1.7.0 [file of the key]
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { join } from 'node:path'
import updateKeys from '../update-keys.json' with { type: 'json' }
import { askPassword } from './ask-password'
import { changeSum, openKey, readDescription, signDescription } from './update-keys'

const REPOSITORY = 'sharjeelfaiq/grabmux'
const SUMS = 'SHA256SUMS.txt'

const gh = (...args: string[]) => execFileSync('gh', args, { encoding: 'utf8' }).trim()

/** The commit of the tag. It has to be on main, and release.yml must have made the file from it. */
function checkOrigin(version: string, file: string): string {
  const commit = gh('api', `repos/${REPOSITORY}/commits/${version}`, '--jq', '.sha')
  const place = gh('api', `repos/${REPOSITORY}/compare/${commit}...main`, '--jq', '.status')
  if (place !== 'ahead' && place !== 'identical') throw new Error('Its commit is not on main')
  const workflow = `${REPOSITORY}/.github/workflows/release.yml`
  gh(
    ...['attestation', 'verify', file, '--repo', REPOSITORY, '--signer-workflow', workflow],
    ...['--source-ref', `refs/tags/${version}`, '--source-digest', commit],
    ...['--signer-digest', commit, '--deny-self-hosted-runners'],
  )
  return commit
}

export async function main(_root: string, [version = '', key]: string[]) {
  if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error('Name the version, for example 1.7.0')
  const draft = gh('release', 'view', version, '--repo', REPOSITORY, '--json', 'isDraft')
  if (!(JSON.parse(draft) as { isDraft: boolean }).isDraft) {
    throw new Error(`Version ${version} is published already. Its files are never changed`)
  }
  const locked = readFileSync(key ?? join(homedir(), 'grabmux-update-keys', 'first.pem'), 'utf8')

  const folder = mkdtempSync(join(tmpdir(), 'grabmux-sign-'))
  try {
    const setup = `Grabmux-Setup-${version}.exe`
    const names = [setup, 'latest.yml', SUMS].flatMap((name) => ['--pattern', name])
    gh('release', 'download', version, '--repo', REPOSITORY, '--dir', folder, ...names)
    const [description, sums] = ['latest.yml', SUMS].map((name) => join(folder, name))
    const commit = checkOrigin(version, join(folder, setup))
    const installer = readFileSync(join(folder, setup))
    const found = readDescription(readFileSync(description!, 'utf8'), installer)
    if (found.version !== version) throw new Error(`latest.yml is for version ${found.version}`)

    console.log(`GitHub made this installer from the tag ${version}, which is on main.`)
    console.log(`  Version   ${version}\n  Commit    ${commit}\n  SHA-512   ${found.sha512}`)
    const privateKey = openKey(locked, await askPassword('Password of the key, to sign it: '))
    if (!privateKey) throw new Error('This password does not open the key. Nothing was changed')
    const signed = signDescription(
      readFileSync(description!, 'utf8'),
      installer,
      privateKey,
      updateKeys,
    )
    writeFileSync(description!, signed)
    writeFileSync(sums!, changeSum(readFileSync(sums!, 'utf8'), 'latest.yml', signed))
    gh('release', 'upload', version, '--repo', REPOSITORY, '--clobber', description!, sums!)
    gh('release', 'edit', version, '--repo', REPOSITORY, '--title', `Grabmux ${version}`)
    console.log(`Version ${version} is signed. You can publish the draft now.`)
  } finally {
    rmSync(folder, { recursive: true, force: true })
  }
}
