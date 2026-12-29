// Makes the icons of both apps from the drawing of docs/design/logo.svg: mobile/assets/*.png and
// desktop/build/icon.ico. Also the pictures of the lines that Android shows while the icon is held. Run it again
// only when the logo or one of these pictures changes, in mobile/:
// ../desktop/node_modules/.bin/electron scripts/icons/draw.cjs
const { app, BrowserWindow } = require('electron')
const { writeFileSync } = require('node:fs')
const { join } = require('node:path')
const { ICONS } = require('../../../shared/src/ui/common/icons.ts')
const { ICO_SIZES, PICTURES, SHORTCUTS, icoDrawing, shortcut } = require('./drawings.cjs')

const DRAWABLE = join(__dirname, '../../modules/grabmux-engine/android/src/main/res/drawable')

/** Windows takes PNG pictures inside an .ico file. */
function toIco(pictures) {
  const header = Buffer.alloc(6 + 16 * pictures.length)
  header.writeUInt16LE(1, 2)
  header.writeUInt16LE(pictures.length, 4)
  let offset = header.length
  pictures.forEach(({ size, png }, index) => {
    const at = 6 + 16 * index
    // 0 stands for 256.
    header.writeUInt8(size % 256, at)
    header.writeUInt8(size % 256, at + 1)
    header.writeUInt16LE(1, at + 4)
    header.writeUInt16LE(32, at + 6)
    header.writeUInt32LE(png.length, at + 8)
    header.writeUInt32LE(offset, at + 12)
    offset += png.length
  })
  return Buffer.concat([header, ...pictures.map(({ png }) => png)])
}

void app.whenReady().then(async () => {
  const window = new BrowserWindow({ show: false })
  await window.loadURL('about:blank')
  const draw = async (size, svg) => {
    const data = await window.webContents.executeJavaScript(`new Promise((resolve) => {
      const image = new Image()
      image.onload = () => {
        const canvas = document.createElement('canvas')
        canvas.width = canvas.height = ${size}
        canvas.getContext('2d').drawImage(image, 0, 0, ${size}, ${size})
        resolve(canvas.toDataURL('image/png'))
      }
      image.src = 'data:image/svg+xml,' + encodeURIComponent(${JSON.stringify(svg)})
    })`)
    return Buffer.from(data.split(',')[1], 'base64')
  }
  for (const [name, [size, svg]] of Object.entries(PICTURES)) {
    writeFileSync(join(__dirname, '../../assets', name), await draw(size, svg))
  }
  for (const name of SHORTCUTS) {
    writeFileSync(join(DRAWABLE, `grabmux_${name}.xml`), shortcut(ICONS[name].line))
  }
  const icons = []
  for (const size of ICO_SIZES) {
    icons.push({ size, png: await draw(size, icoDrawing(size)) })
  }
  writeFileSync(join(__dirname, '../../../desktop/build/icon.ico'), toIco(icons))
  app.quit()
})
