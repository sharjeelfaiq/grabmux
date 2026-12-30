// What draw.cjs makes, as text. A test compares the files with it.
const PATH = 'M9 6v6l7 6 7-6V6M16 18v8'
/** At 16 pixels, the outer lines are half a pixel further out, so that they stay sharp. */
const SMALL_PATH = 'M8 6v6l8 6 8-6V6M16 18v8'

const line = (path, more = '') =>
  `<path d="${path}" fill="none" stroke="#121512" stroke-width="4"${more}/>`
/** In a square of 32, made smaller around its middle. */
const drawing = (scale, back, lines = line(PATH)) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">${back}
  <g transform="translate(16 16) scale(${scale}) translate(-16 -16)">
  ${lines}</g></svg>`
const square = (corner) => `<rect width="32" height="32" rx="${corner}" fill="#ffc629"/>`

/**
 * Android gives this one the colours of the phone and keeps only how strong each point is. So one of the two lines
 * is paler, and still has 3 to 1 on Android's grounds. It is 48 of 108 high, the least that Google asks for.
 */
const TWO_LINES = line('M23 6v6l-7 6', ' opacity="0.65"') + line('M9 6v6l7 6v8')

/** Their size in pixels and their drawing, for mobile/assets. */
const PICTURES = {
  // For places that show the icon as it is.
  'icon.png': [1024, drawing(1, square(0))],
  // Android cuts its own shape. Only the middle two thirds are always visible.
  'icon-front.png': [1024, drawing(0.62, '')],
  'icon-one-colour.png': [1024, drawing(0.72, '', TWO_LINES)],
  'splash.png': [448, drawing(1, square(8))],
}

const ICO_SIZES = [16, 20, 24, 32, 40, 48, 64, 128, 256]
const icoDrawing = (size) => drawing(1, square(8), line(size === 16 ? SMALL_PATH : PATH))

/** The lines of the held icon, which have the names of ICONS in shared/src/ui/common/icons.ts. */
const SHORTCUTS = ['paste', 'statuses', 'downloading']
const vector = (path) => `    <vector
      android:width="108dp"
      android:height="108dp"
      android:viewportWidth="72"
      android:viewportHeight="72">
      <group
        android:translateX="24"
        android:translateY="24">
        <path
          android:pathData="${path}"
          android:strokeColor="#FF121512"
          android:strokeLineCap="round"
          android:strokeLineJoin="round"
          android:strokeWidth="2" />
      </group>
    </vector>`
/** Android cuts the ground to the shape of its own ones. The last part is for the colours of the phone. */
const shortcut = (path) => `<!-- Made by mobile/scripts/icons/draw.cjs. -->
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
  <background>
    <color android:color="#FFFFC629" />
  </background>
  <foreground>
${vector(path)}
  </foreground>
  <monochrome>
${vector(path)}
  </monochrome>
</adaptive-icon>
`

module.exports = { ICO_SIZES, PICTURES, SHORTCUTS, icoDrawing, shortcut }
