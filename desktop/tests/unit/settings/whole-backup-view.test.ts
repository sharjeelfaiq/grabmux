import { expect, it } from 'vitest'
import type { BackupWorkState, RestoreContent } from '@shared/api'
import {
  driveTexts,
  FOLDER_BACKUP_NOTE,
  restoreTexts,
  workTexts,
} from '@shared/ui/settings/whole-backup-view'

const GB = 1024 ** 3
const work = (change: Partial<BackupWorkState>): BackupWorkState => ({
  ...{ what: 'backup', step: 'done', title: null, problem: null, folder: 'D:\\x', lastAt: null },
  drive: null,
  ...{ done: 0, all: 0, bytes: 0, total: 0, copied: 0, there: 0, gone: 0 },
  ...{ tooLarge: 0, refused: 0, unread: 0, missing: 0, ...change },
})
const linesOf = (change: Partial<BackupWorkState>) => workTexts(work(change)).lines
const content = (change: Partial<RestoreContent>): RestoreContent => ({
  ...{ status: 'ok', madeAt: 0, system: 'Android', badLists: 0, videos: 40, here: 0 },
  ...{ ready: 0, bytes: 0, missing: 0, listed: 0, changed: 0, ...change },
})

const BACKUPS: [Partial<BackupWorkState>, string[]][] = [
  [{ step: 'idle' }, []],
  [{ step: 'looking' }, ['Looking at your files']],
  [
    { step: 'copying', title: 'Kites', done: 11, all: 40, bytes: 1.2 * GB, total: 5 * GB },
    ['Copying 12 of 40: Kites', '1.2 GB of 5.0 GB. Keep Grabmux open.'],
  ],
  [{ all: 40, done: 40, copied: 40 }, ['40 files copied.']],
  [{ all: 1, done: 1, copied: 1, there: 1 }, ['1 file copied. 1 was there already.']],
  [{ all: 3, copied: 3, there: 40 }, ['3 files copied. 40 were there already.']],
  [{ there: 43 }, ['Nothing new. All 43 files are in the backup folder already.']],
  [{ there: 1 }, ['Nothing new. Your file is in the backup folder already.']],
  [
    { step: 'stopped', all: 40, copied: 12 },
    ['Stopped. 12 of 40 files are copied. Press Back up now to go on.'],
  ],
  [{ step: 'stopped', all: 1 }, ['Stopped. 0 of 1 file is copied. Press Back up now to go on.']],
  [{ step: 'stopped' }, ['Stopped. Press Back up now to go on.']],
  [
    { there: 40, tooLarge: 2 },
    [
      'Your list is copied, but no file. 40 were there already.',
      '2 files are over 4 GB, and this drive takes no file of that size. Choose a backup folder on another drive for them.',
    ],
  ],
  [
    { gone: 2, tooLarge: 1, unread: 1 },
    [
      'Your list is copied, but no file.',
      '2 files are not on this PC any more, so they were left out.',
      '1 file is over 4 GB, and this drive takes no file of that size. Choose a backup folder on another drive for it.',
      '1 file could not be copied.',
    ],
  ],
]
const RESTORES: [Partial<BackupWorkState>, string[]][] = [
  [
    { step: 'copying', title: 'Kites', done: 2, all: 25 },
    ['Restoring 3 of 25: Kites', 'Keep Grabmux open.'],
  ],
  [{ all: 25, copied: 25 }, ['25 videos were restored.']],
  [
    { all: 25, copied: 25, missing: 3, refused: 1 },
    [
      '25 videos were restored. 3 have no file here. To get them, choose Download again in their menu.',
      '1 file was left out, because it is no video, sound or picture.',
    ],
  ],
  [
    { missing: 1 },
    ['No video was copied. 1 has no file here. To get it, choose Download again in its menu.'],
  ],
  [
    { step: 'stopped', all: 25, copied: 10 },
    ['Stopped. 10 videos were restored. Restore again to go on.'],
  ],
  [
    { all: 2, copied: 1, unread: 1 },
    [
      '1 video was restored.',
      '1 file could not be read. Check the backup and your internet connection, then restore again.',
    ],
  ],
]

it('says how far a backup is and what became of it', () => {
  for (const [change, lines] of BACKUPS) expect(linesOf(change)).toEqual(lines)
  const problem = 'The drive of the backup folder is full.'
  expect(workTexts(work({ step: 'failed', problem }))).toEqual({ lines: [], problem })
})

it('says the same about a restore', () => {
  for (const [change, lines] of RESTORES) {
    expect(linesOf({ what: 'restore', ...change })).toEqual(lines)
  }
})

it('says what a backup has before it is brought back, and nothing about zero', () => {
  const { lines, canRestore } = restoreTexts(
    content({ here: 12, ready: 25, bytes: 3.4 * GB, missing: 3, changed: 2, badLists: 1 }),
  )
  expect(canRestore).toBe(true)
  expect(lines[0]).toMatch(
    /^This backup was made on Android, .*1970.*\. Nothing here is deleted or replaced\.$/,
  )
  expect(lines.slice(1)).toEqual([
    '40 saved videos are in it. 12 are on this PC already.',
    '25 will be copied to this PC, 3.4 GB.',
    '3 have no file here. They come into your list, where you can choose Download again.',
    '2 files are not the ones in the list, so they stay out.',
    '1 list could not be read, so it was left out.',
  ])
  expect(restoreTexts(content({ videos: 1, ready: 1, bytes: 2048 })).lines.slice(1)).toEqual([
    '1 saved video is in it.',
    '1 will be copied to this PC, 2.0 KB.',
  ])
})

it('offers no restore when there is nothing to do', () => {
  const all = restoreTexts(content({ here: 40 }))
  expect(all.canRestore).toBe(false)
  expect(all.lines[1]).toBe('All of these videos are on this PC already.')
  const listed = restoreTexts(content({ here: 37, missing: 3, listed: 3 }))
  expect(listed.canRestore).toBe(false)
  expect(listed.lines.at(-1)).toBe(
    '3 have no file here. They are in your list already, where you can choose Download again.',
  )
})

const IN_DRIVE = driveTexts(work({ drive: 'folder' }), true)

it('says of a backup in Google Drive what Grabmux cannot see', () => {
  expect(driveTexts(work({}), true)).toEqual([])
  expect(IN_DRIVE).toEqual([
    'Google Drive copies this folder to your account by itself. Grabmux cannot see when that is finished. The Google Drive icon beside the clock shows it.',
    'Your save folder is in Google Drive already, so a backup there keeps every file twice.',
  ])
  expect(driveTexts(work({ drive: 'virtual' }), false)).toEqual(IN_DRIVE.slice(0, 1))
})

it('promises nothing that Grabmux cannot know', () => {
  const texts = [
    ...IN_DRIVE,
    FOLDER_BACKUP_NOTE,
    ...BACKUPS.flatMap(([, lines]) => lines),
    ...RESTORES.flatMap(([, lines]) => lines),
  ]
  for (const text of texts) expect(text).not.toMatch(/\b(uploaded|safe)\b|\u2014/i)
})
