// Installs what the folders need, with the versions of their lock files.
//   npm run setup                  all four folders
//   npm run setup -- website       only what is named
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { FOLDERS, isInstalled, namesFrom, npm, root, stop } from './folders.mjs'

const needed = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8')).engines.node
const [wanted, wantedMinor] = needed.match(/\d+/g).map(Number)
const [major, minor] = process.versions.node.split('.').map(Number)
if (major < wanted || (major === wanted && minor < wantedMinor)) {
  stop(
    `Grabmux needs Node.js ${wanted}.${wantedMinor} or newer, and this is ${process.versions.node}.\n` +
      'Get the newest LTS version from https://nodejs.org and run this again.',
  )
}
if (spawnSync('git', ['--version']).status !== 0) {
  stop('Git is missing. Get it from https://git-scm.com and run this again.')
}

const named = namesFrom(process.argv.slice(2), FOLDERS)
const chosen = named.length > 0 ? named : FOLDERS
// Both apps install shared/ too, as the last step of their own.
const bringsShared = chosen.includes('desktop') || chosen.includes('mobile')
for (const folder of chosen) {
  if (folder === 'shared' && bringsShared) continue
  console.log(`\n${folder}: installing`)
  if (!npm(folder, ['ci']).isDone) {
    stop(`${folder} could not be installed. The reason is in the lines above.`)
  }
}

console.log(`\nInstalled: ${FOLDERS.filter(isInstalled).join(', ')}.`)
const starts = chosen.filter((folder) => folder !== 'shared')
if (starts.length > 0) console.log(`Start one with: npm run ${starts.join(', npm run ')}`)
console.log('Check your changes with: npm run check')
