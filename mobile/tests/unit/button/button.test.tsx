import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { AppState, Linking, Platform } from 'react-native'
import { access } from '../../native/button'

const { ButtonLine } = jest.requireActual<typeof import('@/features/button/button-line')>(
  '@/features/button/button-line',
)
const top = join(__dirname, '../../../..')
const read = (file: string) => readFileSync(join(top, file), 'utf8')
const MODULE = 'mobile/modules/grabmux-button/android/src/main'
const code = (name: string) => read(`${MODULE}/java/app/grabmux/button/${name}.kt`)

let comeToFront: () => void
beforeEach(() => {
  Object.assign(access, { isOn: false, isStuck: false, opened: 0, picked: new Set() })
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
    comeToFront = () => listener('active')
    return { remove: jest.fn() }
  })
})
const press = (name: string | RegExp, role = 'button') =>
  act(async () => void (await fireEvent.press(screen.getByRole(role as 'button', { name }))))
const open = async () => {
  await render(<ButtonLine />)
  await press(/^Button over other apps/)
}

describe('the line in Settings', () => {
  it('is off at first, and leads to Android only after an app was picked', async () => {
    await open()
    expect(screen.getByText('Off')).toBeTruthy()
    expect(screen.getByText(/also messages and passwords/)).toBeTruthy()
    expect(screen.getByText(/Some bank apps do not open/)).toBeTruthy()
    await press('Turn on in Android')
    expect(access.opened).toBe(0)
    expect(screen.getByRole('checkbox', { name: 'Instagram', checked: false })).toBeTruthy()
    await press('Instagram', 'checkbox')
    expect([...access.picked]).toEqual(['com.instagram.android'])
    await press('Turn on in Android')
    expect(access.opened).toBe(1)
    await press('Instagram', 'checkbox')
    expect([...access.picked]).toEqual([])
  })

  it.each([
    [31, false],
    [33, true],
  ])(
    'on Android API %i, a restricted setting is explained after a try: %s',
    async (version, is) => {
      Object.defineProperty(Platform, 'Version', { get: () => version, configurable: true })
      const app = jest.spyOn(Linking, 'openSettings').mockResolvedValue()
      access.picked.add('com.whatsapp')
      await open()
      expect(screen.queryByText(/restricted/)).toBeNull()
      await press('Turn on in Android')
      expect(screen.queryByText(/Allow restricted settings/) !== null).toBe(is)
      if (!is) return
      await press('Open App info')
      expect(app).toHaveBeenCalled()
    },
  )

  it('notices what was changed in Android, and gives the access back', async () => {
    await open()
    access.isOn = true
    await act(() => comeToFront())
    await waitFor(() => expect(screen.getByText('On')).toBeTruthy())
    expect(screen.queryByText(/also messages/)).toBeNull()
    await press('Turn off')
    expect(access.isOn).toBe(false)
    expect(screen.getByText('Off')).toBeTruthy()
  })

  it('leads to Android when only Android can turn it off', async () => {
    Object.assign(access, { isOn: true, isStuck: true })
    await open()
    await press('Turn off')
    expect(access.opened).toBe(1)
    expect(screen.getByText('On')).toBeTruthy()
  })
})

describe('the code in Kotlin', () => {
  it('knows the same apps as the manifest', () => {
    const manifest = read(`${MODULE}/AndroidManifest.xml`)
    const asked = [...manifest.matchAll(/<package android:name="([\w.]+)"/g)].map(([, id]) => id)
    const known = [...code('Apps').matchAll(/OtherApp\(\s*"([\w.]+)"/g)].map(([, id]) => id)
    expect(known).toEqual(asked)
  })

  it('opens the panel and the statuses through doors that the app has', () => {
    const service = code('ButtonService')
    const engine = 'mobile/modules/grabmux-engine/android/src/main/java/app/grabmux/engine'
    for (const [name, file] of [
      ['ShareEntry', 'ShareEntry.kt'],
      ['ShortcutActivity', 'Shortcuts.kt'],
    ] as const) {
      expect(service).toContain(`"app.grabmux.engine.${name}"`)
      expect(read(`${engine}/${file}`)).toContain(`class ${name} : Activity()`)
    }
    expect(read(`${engine}/Shortcuts.kt`)).toContain('NAME = "app.grabmux.SHORTCUT"')
    expect(service).toContain('"app.grabmux.SHORTCUT", "statuses"')
    expect(read(`${engine}/Copied.kt`)).toMatch(/"copied"[^]*TIME = "time"/)
    expect(code('CopiedLink')).toContain('getSharedPreferences("copied"')
  })

  it('looks at the screen and presses something in one place, which only a tap reaches', () => {
    const files = readdirSync(join(top, MODULE, 'java/app/grabmux/button'))
    const using = (pattern: RegExp) => files.filter((file) => pattern.test(code(file.slice(0, -3))))
    expect(using(/performAction|\.getChild\(/)).toEqual(['Screen.kt'])
    expect(using(/primaryClip\b/)).toEqual(['CopiedLink.kt'])
    expect(using(/performGlobalAction|dispatchGesture|takeScreenshot|Log\./)).toEqual([])
    const service = code('ButtonService')
    expect(service.match(/Screen\(this/g)).toHaveLength(1)
    expect(service).toMatch(/fun tap\(\)[^]*linkOf\(here\)[^]*fun linkOf[^]*Screen\(this, here\)/)
    const config = read(`${MODULE}/res/xml/grabmux_button.xml`)
    expect(config).toContain('accessibilityEventTypes="typeWindowStateChanged|typeWindowsChanged"')
    expect(config).not.toMatch(/canPerformGestures|canTakeScreenshot|canRequestFilterKeyEvents/)
  })
})

const NAMES =
  /grabmux-button|features\/button|button-line|button-tests|StandIn\b|GM-577|overApps|[Bb]utton over other apps/
// The owner wants to be able to take it out in one step. docs/android/button.md names every other place.
it('is named only in the places that the page about removing it lists', () => {
  const page = read('docs/android/button.md')
  const own =
    /^mobile\/(modules\/grabmux-button|src\/features\/button|tests\/unit\/button)\/|^docs\/android\/button\.md$/
  const folders = [
    ...['mobile/src', 'mobile/tests', 'mobile/scripts', 'mobile/modules'],
    ...['shared/src', 'shared/scripts', 'shared/tests', 'docs'],
  ]
  const found = folders.flatMap((folder) =>
    readdirSync(join(top, folder), { withFileTypes: true, recursive: true })
      .filter((file) => file.isFile() && /\.(m?[jt]sx?|java|kt|xml|sh|md)$/.test(file.name))
      .map((file) =>
        join(file.parentPath, file.name)
          .slice(top.length + 1)
          .replaceAll('\\', '/'),
      )
      .filter((file) => !own.test(file))
      .filter((file) => NAMES.test(read(file))),
  )
  expect(found.filter((file) => !page.includes(`\`${file}\``))).toEqual([])
})
