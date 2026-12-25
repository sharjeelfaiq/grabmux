// Makes the icons of both apps from the drawing of docs/design/logo.svg: mobile/assets/*.png and
// desktop/build/icon.ico. Run it again only when the logo changes, in mobile/:
// ../desktop/node_modules/.bin/electron scripts/icons/draw.cjs
const { app, BrowserWindow } = require('electron')
const { writeFileSync } = require('node:fs')
const { join } = require('node:path')

const PATH = 'M9 6v6l7 6 7-6V6M16 18v8'
/** At 16 pixels, the outer lines are half a pixel further out, so that they stay sharp. */
const SMALL_PATH = 'M8 6v6l8 6 8-6V6M16 18v8'
/** The drawing in a square of 32, made smaller around its middle. */
const drawing = (scale, back, path = PATH) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">${back}
  <g transform="translate(16 16) scale(${scale}) translate(-16 -16)">
  <path d="${path}" fill="none" stroke="#121512" stroke-width="4"/></g></svg>`
const square = (corner) => `<rect width="32" height="32" rx="${corner}" fill="#ffc629"/>`

const PICTURES = {
  // For places that show the icon as it is.
  'icon.png': [1024, drawing(1, square(0))],
  // Android cuts its own shape. Only the middle two thirds are always visible.
  'icon-front.png': [1024, drawing(0.62, '')],
  'splash.png': [448, drawing(1, square(8))],
}
const ICO_SIZES = [16, 20, 24, 32, 40, 48, 64, 128, 256]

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
  const icons = []
  for (const size of ICO_SIZES) {
    const svg = drawing(1, square(8), size === 16 ? SMALL_PATH : PATH)
    icons.push({ size, png: await draw(size, svg) })
  }
  writeFileSync(join(__dirname, '../../../desktop/build/icon.ico'), toIco(icons))
  app.quit()
})
