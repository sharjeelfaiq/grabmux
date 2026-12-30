import { readdirSync, readFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { newestApp } from '@/backend/app-updater'
import { linkIn } from '@/backend/opened-link'
import { COLOURS } from '@/ui/colours'
import { SPRINGS, springing, TIMES } from '@/ui/motion'
import { SIZES } from '@/ui/text'
import { contrast } from '../../../shared/tests/contrast'

const root = join(__dirname, '../..')

describe('the colours', () => {
  const styles = readFileSync(join(root, '../desktop/src/renderer/src/styles.css'), 'utf8')

  it('are the ones of the desktop app', () => {
    for (const [name, [light, dark]] of Object.entries(COLOURS)) {
      const value = new RegExp(`--color-${name}: ([^;]+);`).exec(styles)?.[1] ?? ''
      const found = value.match(/#[0-9a-f]{6}/g) ?? []
      expect([name, found[0], found[1] ?? found[0]]).toEqual([name, light, dark])
    }
  })
})

const design = readFileSync(join(root, '../docs/design/README.md'), 'utf8')
const engine = join(root, 'modules/grabmux-engine/android/src/main/java/app/grabmux/engine')

it('tells Android about its work on one thread, so that nothing older can come last', () => {
  const code = readFileSync(join(engine, 'GrabmuxEngineModule.kt'), 'utf8')
  for (const name of ['startWork', 'updateWork', 'endWork']) {
    const [, own] = code.split(`AsyncFunction("${name}")`)
    expect([name, own?.split('AsyncFunction(')[0]]).toEqual([
      name,
      expect.stringContaining('.runOnQueue(Queues.MAIN)'),
    ])
  }
})

it('has the yellow of docs/design in notifications, which Android draws on its own grounds', () => {
  const code = readFileSync(join(engine, 'Notices.kt'), 'utf8')
  const colour = `#${/COLOUR = 0xFF(\w{6})/.exec(code)?.[1]?.toLowerCase()}`
  expect(design).toContain(`The yellow of a notification is \`${colour}\``)
  // White, and the greys of Android's light and dark themes.
  for (const ground of ['#ffffff', '#f0f0f0', '#303030', '#1f1f1f']) {
    expect(contrast(colour, ground)).toBeGreaterThanOrEqual(3)
  }
})

it('has the sizes of type of docs/design', () => {
  for (const [name, { fontSize, lineHeight }] of Object.entries(SIZES)) {
    expect(design).toMatch(
      new RegExp(`^\\| ${name} +\\|[^|]+\\| +\`${fontSize}/${lineHeight}\``, 'mi'),
    )
  }
})

it('has the springs of docs/design', () => {
  for (const [name, { damping, stiffness }] of Object.entries(SPRINGS)) {
    expect(design).toMatch(
      new RegExp(`^\\| ${name} +\\| \`${damping}\` +\\| \`${stiffness}\``, 'mi'),
    )
  }
  // Only the small part that is pressed goes past its place, and by less than a tenth.
  const past = ({ damping }: { damping: number }) =>
    Math.exp((-Math.PI * damping) / Math.sqrt(1 - damping ** 2))
  expect(past(SPRINGS.press)).toBeLessThan(0.1)
  expect(past(SPRINGS.page)).toBeLessThan(0.002)
  // The number that Google's own table for these two gives.
  expect(springing('press').damping).toBeCloseTo(33.94, 2)
  expect(springing('page').damping).toBeCloseTo(47.62, 2)
  // What is large ends at its place, and only a small part swings past it.
  expect(springing('page').overshootClamping).toBe(true)
  expect(springing('press').overshootClamping).toBe(false)
})

it('moves as docs/design says', () => {
  for (const [name, value] of Object.entries(TIMES)) {
    const row = new RegExp(`^\\| ${name} +\\|[^|]+\\| `, 'mi').source
    expect(design).toMatch(new RegExp(`${row}\`${value} ms\``, 'mi'))
  }
})

describe('the source code', () => {
  const files = [join(root, 'src'), join(root, 'modules')].flatMap((folder) =>
    readdirSync(folder, { recursive: true, encoding: 'utf8' })
      .filter((name) => /\.(tsx?|kt|xml)$/.test(name))
      .map((name) => ({ name, text: readFileSync(join(folder, name), 'utf8') })),
  )
  const filesWith = (pattern: RegExp) =>
    files.filter(({ text }) => pattern.test(text)).map(({ name }) => basename(name))

  it('starts programs in one reviewed place, and never through a shell', () => {
    expect(filesWith(/ProcessBuilder|Runtime\.getRuntime/)).toEqual(['Programs.kt'])
    expect(filesWith(/"(\/system\/bin\/)?sh"|\beval\(|new Function/)).toEqual([])
  })

  it('names no web address except GitHub', () => {
    const hosts = files.flatMap(({ text }) =>
      [...text.matchAll(/(?:https?|wss?):\/\/([\w.-]+)/g)].map((match) => match[1]),
    )
    expect([...new Set(hosts)].sort()).toEqual([
      'api.github.com',
      'github.com',
      // Only a name for the attributes of Android's own files.
      'schemas.android.com',
      // Android is only asked which proxy it uses for such a site.
      'www.youtube.com',
    ])
  })

  it('gives the clock of Android the colours of the app', () => {
    const clocks = files.filter(({ text }) => text.includes('name="GrabmuxClock"'))
    const colours = clocks.map(({ text }) => /colorAccent">(#\w+)</.exec(text)?.[1])
    // The folder for the dark theme comes after the other one.
    expect(colours).toEqual(COLOURS.foreground)
  })

  it('gives the panel for a shared link the colours of the app before the app has started', () => {
    const shared = files.filter(({ text }) => text.includes('name="grabmux_ground"'))
    const colour = (name: string) =>
      shared.map(({ text }) => new RegExp(`${name}">(#\\w+)<`).exec(text)?.[1])
    expect(colour('grabmux_ground')).toEqual(COLOURS.ground)
    expect(colour('grabmux_words')).toEqual(COLOURS.foreground)
  })

  it('takes every size of type from one table', () => {
    expect(filesWith(/fontSize: ?[\d(]/)).toEqual(['text.tsx'])
  })

  it('lets every text grow with the letters of the phone', () => {
    // Only the bar at the bottom has no more room, and a heading keeps its longest word whole.
    expect(filesWith(/maxFontSizeMultiplier|allowFontScaling/).sort()).toEqual([
      'tabs.tsx',
      'text.tsx',
    ])
  })

  it('answers every press in the same way, from one place', () => {
    const own =
      /\bPressable\b[^}]*\} from 'react-native'|\bTouchable[A-Z]|android_ripple|<Text\b[^>]*onPress/
    expect(filesWith(own)).toEqual(['pressable.tsx'])
    // A part that draws the answer further inside may not forget it.
    const inside = files.filter(({ text }) => /^ +isDrawnInside$/m.test(text))
    expect(inside.map(({ name }) => basename(name)).sort()).toEqual([
      'button.tsx',
      'chips.tsx',
      'connected.tsx',
      'group.tsx',
      'play-buttons.tsx',
      'tabs.tsx',
    ])
    expect(inside.every(({ text }) => /<(Answer|Ground|EndsGround)\b/.test(text))).toBe(true)
  })

  it('gives each group with a name a view of its own, because Android leaves out the others', () => {
    const groups = files.flatMap(({ name, text }) =>
      [...text.matchAll(/<(?:Animated\.)?View\b(?:=>|[^>])*>/g)].flatMap(([tag]) =>
        /accessibility(Label|Role)=|\.\.\.group\b/.test(tag) ? [{ name, tag }] : [],
      ),
    )
    expect(groups.length).toBeGreaterThan(5)
    const kept = /\baccessible\b|collapsable=\{false\}|testID=|accessibilityViewIsModal/
    expect(groups.filter(({ tag }) => !kept.test(tag))).toEqual([])
  })

  it('opens web pages in one reviewed place', () => {
    expect(filesWith(/Linking\.openURL/)).toEqual(['start-backend.ts'])
    expect(filesWith(/WebView/)).toEqual([])
  })
})

describe('what another app sends', () => {
  it.each([
    ['https://youtu.be/dQw4w9WgXcQ?si=x', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ'],
    ['A title https://www.youtube.com/shorts/dQw4w9WgXcQ', 'watch?v=dQw4w9WgXcQ'],
    ['grabmux://video/dQw4w9WgXcQ', 'watch?v=dQw4w9WgXcQ'],
    [
      'Check out this video! #kites https://www.tiktok.com/@someone/video/7300000000000000001?_r=1',
      'https://www.tiktok.com/@/video/7300000000000000001',
    ],
    [
      'Someone made this (https://vt.tiktok.com/ZSmadeUp1/). Nice!',
      'https://vt.tiktok.com/ZSmadeUp1',
    ],
    ['https://www.facebook.com/share/r/1MadeUpAbC/?mibextid=x', 'facebook.com/share/r/1MadeUpAbC'],
    [
      'See it here:\nhttps://www.instagram.com/reel/CKiteReel01/?igsh=x',
      'instagram.com/p/CKiteReel01',
    ],
    [
      'grabmux://open/https%3A%2F%2Fwww.instagram.com%2Freel%2FCKiteReel01%2F',
      'https://www.instagram.com/p/CKiteReel01/',
    ],
  ])('finds the video in "%s"', (text, link) => {
    expect(linkIn(text)).toContain(link)
  })

  it.each([
    'grabmux://settings',
    'grabmux://open/https%3A%2F%2Fexample.com%2Fa',
    'grabmux://video/../x',
    'only words',
    '',
  ])('finds nothing in "%s"', (text) => expect(linkIn(text)).toBeUndefined())

  it('keeps another address, so that the page can explain it', () => {
    expect(linkIn('Look: https://example.com/a')).toBe('https://example.com/a')
  })
})

describe('new versions of the app', () => {
  const release = (tag: string, change: object = {}, asset: object = {}) => {
    const name = `Grabmux-${tag.replace('android-', '')}.apk`
    return {
      tag_name: tag,
      draft: false,
      prerelease: false,
      assets: [
        {
          name,
          size: 5,
          digest: `sha256:${'a'.repeat(64)}`,
          browser_download_url: `https://github.com/sharjeelfaiq/grabmux/releases/download/${tag}/${name}`,
          ...asset,
        },
      ],
      ...change,
    }
  }

  it('takes the highest Android version and leaves out Windows and drafts', () => {
    const found = newestApp([
      release('1.6.0'),
      release('android-1.9.0'),
      release('android-1.10.0'),
      release('android-2.0.0', { draft: true }),
      release('android-3.0.0', { prerelease: true }),
    ])
    expect(found).toMatchObject({ version: '1.10.0', bytes: 5 })
  })

  it.each([
    ['has no checksum', { digest: null }],
    ['is somewhere else', { browser_download_url: 'https://example.com/Grabmux-1.0.0.apk' }],
    ['has another name', { name: 'other.apk' }],
  ])('refuses a file that %s', (_name, asset) => {
    expect(newestApp([release('android-1.0.0', {}, asset)])).toBeNull()
  })
})
