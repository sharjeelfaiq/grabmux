/** The height of the strip above the page, where Windows draws its three buttons. */
const TITLE_BAR_HEIGHT = 32

/** What Windows draws itself. The same colours are in the page's styles.css, and a test compares them. */
export const WINDOW_COLOURS = {
  light: { background: '#ffffff', sidebar: '#eef0ea', foreground: '#171b18' },
  dark: { background: '#181c1a', sidebar: '#101312', foreground: '#f1f3ee' },
} as const

export function windowColours(isDark: boolean) {
  const { background, sidebar, foreground } = WINDOW_COLOURS[isDark ? 'dark' : 'light']
  return {
    backgroundColor: background,
    titleBarOverlay: { color: sidebar, symbolColor: foreground, height: TITLE_BAR_HEIGHT },
  }
}
