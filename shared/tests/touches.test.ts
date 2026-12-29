import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'

// The table under Touches in docs/design/README.md has everything that a finger or a mouse can do besides a
// plain press and scrolling. A new one in the code fails here until it stands there with its second way.
const top = join(import.meta.dirname, '../..')
const read = (file: string) => readFileSync(join(top, file), 'utf8')

const rows = read('docs/design/README.md')
  .split('\n## Touches\n')[1]!
  .split('\n## ')[0]!
  .split('\n')
  .filter((line) => line.startsWith('|'))
  .slice(2)
  .map((line) => {
    const cells = line.split('|').map((cell) => cell.trim())
    const [where, android, windows, does, second, code] = cells.slice(1, -1)
    return { where, touches: [android, windows], does, second, file: code?.replaceAll('`', '') }
  })

/** How a touch looks in the code of the two apps. The two views are those that move something with a finger. */
const TOUCH =
  /\bonLongPress[=:]|\bonStartShouldSetResponderCapture\b|\bonResponderGrant=|= useDragged\(|\bpagingEnabled\b|<SwipeAway\b|\bonWheel=|\bonContextMenu[=:]|'contextmenu'|'context-menu'|\bonPointerDown\b|\bonDoubleClick=|\bevent\.button !== 3\b|\bonDragStart=|\bonTouchMove\b|\bevent\.shiftKey\b|\bdataTransfer\b/
const inCode = ['mobile/src', 'desktop/src/renderer/src', 'desktop/src/main'].flatMap((folder) =>
  readdirSync(join(top, folder), { recursive: true, encoding: 'utf8' })
    .map((file) => `${folder}/${file.replaceAll('\\', '/')}`)
    .filter((file) => /\.tsx?$/.test(file) && TOUCH.test(read(file))),
)

it('has every touch of the code, and none that is gone', () => {
  expect([...new Set(rows.map(({ file }) => file))].sort()).toEqual(inCode.sort())
})

it('has a second way for each of them', () => {
  for (const { where, does, second } of rows) {
    expect(does, where).toBeTruthy()
    expect(second, `${where}: a button or a key`).toMatch(/\w{3}/)
  }
})

it('gives a touch only one meaning in one place', () => {
  const places = rows.flatMap(({ where, touches }) =>
    touches.flatMap((touch, app) => (touch === '-' ? [] : [`${app} ${where}: ${touch}`])),
  )
  expect(new Set(places).size).toBe(places.length)
})

it('takes the light tap from Android, which needs no permission', () => {
  const feeling = read(
    'mobile/modules/grabmux-engine/android/src/main/java/app/grabmux/engine/Feeling.kt',
  )
  expect(feeling).toContain('performHapticFeedback')
  expect(read('mobile/app.config.ts')).toMatch(/blockedPermissions: \[[^\]]*VIBRATE/)
})
