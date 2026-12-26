/** The height of the three buttons that Windows draws at the top right. The page's own bar is higher. */
const TITLE_BAR_HEIGHT = 40

/** What Windows draws itself. The same colours are in the page's styles.css, and a test compares them. */
export const WINDOW_COLOURS = {
  light: { background: '#ffffff', foreground: '#121512' },
  dark: { background: '#0e100f', foreground: '#f4f6f2' },
} as const

export function windowColours(isDark: boolean) {
  const { background, foreground } = WINDOW_COLOURS[isDark ? 'dark' : 'light']
  return {
    backgroundColor: background,
    titleBarOverlay: { color: background, symbolColor: foreground, height: TITLE_BAR_HEIGHT },
  }
}
