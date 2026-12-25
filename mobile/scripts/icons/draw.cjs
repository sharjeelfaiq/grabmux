// Makes assets/*.png from the drawing of docs/design/logo.svg. Run it again only when the logo
// changes: ../desktop/node_modules/.bin/electron scripts/icons/draw.cjs
const { app, BrowserWindow } = require('electron')
const { writeFileSync } = require('node:fs')
const { join } = require('node:path')

const PATH = 'M9 6v6l7 6 7-6V6M16 18v8'
/** The drawing in a square of 32, made smaller around its middle. */
const drawing = (scale, back) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">${back}
  <g transform="translate(16 16) scale(${scale}) translate(-16 -16)">
  <path d="${PATH}" fill="none" stroke="#ffc629" stroke-width="4"/></g></svg>`

const PICTURES = {
  // For places that show the icon as it is.
  'icon.png': [1024, drawing(1, '<rect width="32" height="32" fill="#1d211f"/>')],
  // Android cuts its own shape. Only the middle two thirds are always visible.
  'icon-front.png': [1024, drawing(0.62, '')],
  'splash.png': [448, drawing(1, '<rect width="32" height="32" rx="4" fill="#1d211f"/>')],
}

void app.whenReady().then(async () => {
  const window = new BrowserWindow({ show: false })
  await window.loadURL('about:blank')
  for (const [name, [size, svg]] of Object.entries(PICTURES)) {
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
    writeFileSync(join(__dirname, '../../assets', name), Buffer.from(data.split(',')[1], 'base64'))
  }
  app.quit()
})
