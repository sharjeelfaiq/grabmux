// For the trial of GM-574, and not a part of the app: finds out how Google Drive behaves on this PC.
//   npm run try-drive -- "G:\My Drive"
//   npm run try-drive -- "C:\Users\me\My Drive"
// It makes small files in a folder of its own there, deletes them again, and prints only yes or no.
// It takes about two minutes. Whoever runs it has to look at the website of Drive once meanwhile.
import { randomBytes } from 'node:crypto'
import { constants } from 'node:fs'
import {
  link,
  mkdtemp,
  open,
  readFile,
  rename,
  rm,
  stat,
  statfs,
  writeFile,
} from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, parse, resolve } from 'node:path'
import { setTimeout as wait } from 'node:timers/promises'
import { FAT_LIMIT, folderExists } from '@shared/backend/files/folders'
import { copyIn } from '../src/main/platform/copy-in'
import { driveOf, findDrive, prepareDrive } from '../src/main/platform/drive'

const USAGE = 'Usage: npm run try-drive -- <a folder in Google Drive>'
const ALONE = 0x10000000
const WHILE_COPYING = ['.tmp.driveupload', '.tmp.drivedownload']

const isDone = (action: Promise<unknown>) =>
  action.then(
    () => true,
    () => false,
  )
async function say(question: string, answer: boolean | Promise<boolean>): Promise<void> {
  console.log(`${(await Promise.resolve(answer).catch(() => false)) ? 'yes' : 'no '}  ${question}`)
}

/** In the folder or in one above it. */
async function hasSign(folder: string): Promise<boolean> {
  for (let one = folder; ; one = dirname(one)) {
    for (const name of WHILE_COPYING) if (await folderExists(join(one, name))) return true
    if (dirname(one) === one) return false
  }
}

async function takes(folder: string, bytes: number): Promise<boolean> {
  const file = join(folder, 'large.bin')
  const opened = await open(file, 'wx')
  try {
    return await isDone(opened.truncate(bytes))
  } finally {
    // Otherwise all of it would be written now.
    await opened.truncate(0)
    await opened.close()
    await rm(file)
  }
}

async function tryFiles(folder: string, own: string): Promise<void> {
  const file = join(own, 'one.bin')
  await writeFile(file, randomBytes(1000))
  await say('A file can have a second name (a hard link)', isDone(link(file, join(own, 'two.bin'))))
  await say('A file can be renamed to its own name', isDone(rename(file, file)))
  await say('A file can be renamed', isDone(rename(file, join(own, 'three.bin'))))
  const source = join(tmpdir(), `grabmux-trial-${randomBytes(4).toString('hex')}.bin`)
  await writeFile(source, randomBytes(8 * 1024 * 1024))
  try {
    await say(
      "Grabmux's own way of copying a file works",
      isDone(copyIn(source, own, 'copied', '.bin')),
    )
  } finally {
    await rm(source, { force: true })
  }
  let isSeen = false
  for (let second = 0; second < 30 && !isSeen; second++) {
    isSeen = await hasSign(folder)
    await wait(1000)
  }
  await say('While Drive copies files, it has a folder for that there or above', isSeen)
  await say('A file of 4 GB is accepted', takes(own, FAT_LIMIT))
  await say('A file over 4 GB is accepted', takes(own, FAT_LIMIT + 1))
}

async function tryLock(own: string): Promise<void> {
  const part = join(own, '.grabmux-0a1b2c3d.part')
  const { O_CREAT, O_EXCL, O_RDWR } = constants
  const opened = await open(part, O_CREAT | O_EXCL | O_RDWR | ALONE)
  try {
    await opened.write(randomBytes(1000))
    await say('Other programs can read a locked file', isDone(readFile(part)))
    console.log(
      'Look at drive.google.com now. Is a file that ends in .part there? You have 60 seconds.',
    )
    await wait(60_000)
  } finally {
    await opened.close()
  }
  await say('The file is free at once after that', isDone(rename(part, part)))
}

export async function main(_root: string, [folderText]: string[]): Promise<void> {
  const folder = resolve(folderText ?? '')
  if (!folderText || !(await folderExists(folder))) return console.log(USAGE)
  prepareDrive(tmpdir(), true)
  const { root } = parse(folder)
  for (const name of ['.shortcut-targets-by-id', 'My Drive', 'Shared drives']) {
    await say(`${name} is at the top of the drive`, folderExists(join(root, name)))
  }
  await say('Drive has a folder for copying there or above, also now', hasSign(folder))
  const kind = await driveOf(folder)
  await say('Grabmux takes it for a folder of the PC that Drive copies', kind === 'folder')
  await say('Grabmux takes it for the letter of Drive', kind === 'virtual')
  const found = await findDrive()
  await say('Grabmux finds My Drive by itself', found !== null)
  await say('It is the one named here', found?.folder.toLowerCase() === folder.toLowerCase())
  const free = async (one: string) => {
    const { bavail, bsize } = await statfs(one)
    return bavail * bsize
  }
  const [there, here] = [await free(folder).catch(() => null), await free(tmpdir())]
  await say('The drive says how much is free', there !== null)
  // The two numbers are not from the same moment.
  const isLikeHere = there !== null && Math.abs(there - here) < 1024 ** 3
  await say('That is as much as on the drive of the PC', isLikeHere)

  const own = await mkdtemp(join(folder, 'Grabmux trial '))
  try {
    await tryFiles(folder, own)
    await tryLock(own)
  } finally {
    await rm(own, { recursive: true, force: true, maxRetries: 20, retryDelay: 500 })
  }
  await say(
    'Everything was deleted again',
    isDone(stat(own)).then((isThere) => !isThere),
  )
}
