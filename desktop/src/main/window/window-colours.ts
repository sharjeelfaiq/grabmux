/** The height of the three buttons that Windows draws at the top right. They fill the bar, see top-bar.tsx. */
const TITLE_BAR_HEIGHT = 48

/** What Windows draws itself. The same colours are in the page's styles.css, and a test compares them. */
export const WINDOW_COLOURS = {
  light: { background: '#ffffff', foreground: '#121512' },
  dark: { background: '#0e100f', foreground: '#f4f6f2' },
} as const

/** With a contrast theme of Windows, its own colours, as the page has them from contrast.css. */
export function windowColours(isDark: boolean, theme?: { background: string; foreground: string }) {
  const { background, foreground } = theme ?? WINDOW_COLOURS[isDark ? 'dark' : 'light']
  return {
    backgroundColor: background,
    titleBarOverlay: { color: background, symbolColor: foreground, height: TITLE_BAR_HEIGHT },
  }
}
