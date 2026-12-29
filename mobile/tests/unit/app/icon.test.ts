import { ICONS } from '@shared/ui/common/icons'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import config from '../../../app.config'
import { ICO_SIZES, PICTURES, SHORTCUTS, shortcut } from '../../../scripts/icons/drawings.cjs'

const top = join(__dirname, '../../../..')
const read = (file: string) => readFileSync(join(top, file))

it('has each picture that the script makes, in its size', () => {
  for (const [name, [size]] of Object.entries(PICTURES)) {
    const picture = read(`mobile/assets/${name}`)
    expect([name, picture.readUInt32BE(16), picture.readUInt32BE(20)]).toEqual([name, size, size])
  }
  const icon = read('desktop/build/icon.ico')
  const sizes = ICO_SIZES.map((_size, index) => icon.readUInt8(6 + 16 * index) || 256)
  expect(sizes).toEqual(ICO_SIZES)
})

it('has a drawing of its own for the colours of the phone', () => {
  const icon = config.android!.adaptiveIcon!
  expect(icon.monochromeImage).toBe('./assets/icon-one-colour.png')
  expect(icon.foregroundImage).toBe('./assets/icon-front.png')
  // Android keeps only how strong a point is, and that tells the two lines apart.
  const [, drawing] = PICTURES['icon-one-colour.png']
  expect(drawing.match(/<path/g)).toHaveLength(2)
  expect(drawing.match(/opacity/g)).toHaveLength(1)
})

it('draws the lines of the held icon as the app does, also in the colours of the phone', () => {
  const folder = 'mobile/modules/grabmux-engine/android/src/main/'
  const code = String(read(`${folder}java/app/grabmux/engine/Shortcuts.kt`))
  const used = [...code.matchAll(/"(\w+)" to R\.drawable\.grabmux_(\w+)/g)]
  expect(used.map(([, name]) => name)).toEqual(SHORTCUTS)
  expect(used.map(([, , file]) => file)).toEqual(SHORTCUTS)
  for (const name of SHORTCUTS) {
    const picture = String(read(`${folder}res/drawable/grabmux_${name}.xml`))
    expect(picture).toBe(shortcut(ICONS[name].line))
  }
})
