import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'

// Both apps have to offer the same. A new action or setting that only one of them uses fails here.
// If the system of the other one does not allow it, add it below with the reason, and to the table
// in docs/android/requirements-check.md.
const ONLY_ONE: Record<string, string> = {
  addFavourite:
    'Android: two taps mark a favourite, and a double click on Windows shows the whole screen (GM-565)',
  drop: 'Windows: a file is dropped on the window. On Android it is shared to Grabmux',
  setAiApps: 'Windows: AI apps on a phone cannot start a program there (GM-269)',
  hiddenNoticeRead: 'Windows: the icon beside the clock, which a phone does not have (GM-273)',
  windowZoom: 'Windows: a phone has a size of text for all apps, and Grabmux follows it (GM-498)',
  setWhenClosed:
    'Windows: an app on a phone has no close button, and downloads go on there (GM-102)',
  getAiSetup: 'Windows: the same',
  copyAiSetup: 'Windows: the same',
  showAiFile: 'Windows: the same',
  getAiActivity: 'Windows: the same',
  stopAiSaves: 'Windows: the same',
  getTerminalSetup: 'Windows: phones have no terminal of this kind (GM-268)',
  copyTerminalLine: 'Windows: the same',
  copyForFriend: 'Windows: the phone has the Share menu of Android (GM-343)',
  MENU_GROUPS: 'Windows: only a right click makes a menu of what the bar for chosen videos offers',
  KEYS_AND_MOUSE: 'Windows: the phone has the list TOUCHES (GM-336)',
  TOUCHES: 'Android: Windows has the list KEYS_AND_MOUSE (GM-336)',
  clockText: 'Both: Windows uses it only through other texts',
  changeView: 'Both: Android uses it only through useHistoryList',
  WHOLE_HISTORY:
    'Windows: a field over the page shows a few saved videos, and Saved shows them all',
  openGroup: 'Windows: Android opens Settings at a line, not at a group',
  STATUS_FILTERS: 'Android: WhatsApp on a PC keeps its statuses locked (GM-326)',
  openOthers: 'Android: the same, for a status that is not saved (GM-327)',
  openSeveral: 'Windows: a phone has the Share menu of Android for several files (GM-308)',
  savedAmong: 'Windows: dragging several files into another program (GM-308)',
  setClock: 'Android: the clock with 12 or 24 hours is a setting of its own there (GM-462)',
  timeOfDayText: 'Android: Windows writes the time into a field of its own (GM-462)',
  setWallpaperColours: 'Android: Windows makes no colours for apps from the wallpaper (GM-479)',
  setStatusBar: 'Android: Windows shows the progress in its taskbar (GM-477)',
  setSharePanel: 'Android: Windows offers a copied link in a notification (GM-332)',
  FOLDER_BACKUP_NOTE:
    'Windows: the phone hands its files to another app, so its note says something else (GM-574)',
  findDrive:
    'Windows: Google Drive is a folder there. Android gives no other app a folder of it (GM-574)',
  saveInDrive: 'Windows: the same',
  driveTexts: 'Windows: the same',
  hearEnd: 'Android: it ends a player some time after a pause. A window keeps its own',
}

const top = join(import.meta.dirname, '../..')
const codeIn = (folder: string) =>
  readdirSync(join(top, folder), { recursive: true, encoding: 'utf8' })
    .filter((file) => /\.tsx?$/.test(file))
    .map((file) => readFileSync(join(top, folder, file), 'utf8'))
const read = (file: string) => readFileSync(join(top, file), 'utf8')
const names = (code: string, pattern: RegExp) =>
  [...code.matchAll(pattern)].map(([, name]) => name!)
const wordsOf = (code: string[]) => new Set(code.join('\n').match(/\w+/g))

const screens = codeIn('shared/src/ui')
const both = wordsOf(screens)
const windows = wordsOf(codeIn('desktop/src'))
const android = wordsOf(codeIn('mobile/src'))
const usedByOne = (name: string) => windows.has(name) !== android.has(name)

const actions = ['api.ts', 'programs-api.ts'].flatMap((file) =>
  names(
    read(`shared/src/${file}`).split(/interface (?:Grabmux|Programs)Api/)[1]!,
    /^ {2}(\w+)\(/gm,
  ),
)
const settings = names(
  read('shared/src/messages/settings.ts').split('settingsSchema = z.object(')[1]!.split('\n})')[0]!,
  /^ {2}(\w+):/gm,
)
/** What a screen can use: functions, stores and what the stores can do. */
const offers = screens.flatMap((code) => [
  ...names(code, /^export (?:async )?(?:const|function) (\w+)/gm),
  ...[...code.matchAll(/^interface \w+(?:Store|State) \{\n([^]*?)^\}/gm)].flatMap(([, body]) =>
    names(body!, /^ {2}(\w+): \(/gm),
  ),
])

it('finds what the apps can use', () => {
  expect(actions).toContain('startDownload')
  expect(settings).toContain('saveFolder')
  expect(offers).toEqual(expect.arrayContaining(['useAppStore', 'chooseSaveFolder', 'drop']))
})

it('offers every action and setting in both apps', () => {
  const missing = [...actions, ...settings].filter(
    (name) => !(name in ONLY_ONE) && !both.has(name) && usedByOne(name),
  )
  expect(missing).toEqual([])
  // What no screen uses is found by check-code.
  expect([...actions, ...settings].filter((name) => !both.has(name) && !windows.has(name))).toEqual(
    [],
  )
})

it('uses what the screens share in both apps, except where a system does not allow it', () => {
  const missing = [
    ...new Set([...offers, ...[...actions, ...settings].filter((name) => !both.has(name))]),
  ].filter(usedByOne)
  expect(missing.filter((name) => !(name in ONLY_ONE))).toEqual([])
  // A reason that is not needed any more has to go.
  expect(Object.keys(ONLY_ONE).filter((name) => !missing.includes(name))).toEqual([])
})
