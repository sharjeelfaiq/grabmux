interface Drawing {
  /** Drawn as a line. */
  line?: string
  /** Filled. */
  solid?: string
}

const dot = (x: number, y: number) => `M${x - 1.7} ${y}a1.7 1.7 0 1 0 3.4 0a1.7 1.7 0 1 0-3.4 0z`

const HEART =
  'M12 19.6 5.2 12.9a4.4 4.4 0 0 1 0-6.2 4.4 4.4 0 0 1 6.2 0l.6.6.6-.6a4.4 4.4 0 0 1 6.2 0 4.4 4.4 0 0 1 0 6.2z'

/** The icons of both apps, on a square of 24 by 24. Each one is Grabmux's own drawing. */
export const ICONS = {
  saved: {
    line: 'M6 5h12a2.5 2.5 0 0 1 2.5 2.5v9A2.5 2.5 0 0 1 18 19H6a2.5 2.5 0 0 1-2.5-2.5v-9A2.5 2.5 0 0 1 6 5z',
    solid: 'm10.3 9 5 3-5 3z',
  },
  statuses: {
    line: 'M8.6 12a3.4 3.4 0 1 0 6.8 0a3.4 3.4 0 1 0-6.8 0zM12 3.5a8.5 8.5 0 0 1 7.4 4.3M20.5 12a8.5 8.5 0 0 1-4.3 7.4M12 20.5A8.5 8.5 0 0 1 3.5 12M4.6 7.8A8.5 8.5 0 0 1 8 4.6',
  },
  downloading: { line: 'M12 4v11M7.5 11 12 15.5l4.5-4.5M5 20h14' },
  paste: {
    line: 'M8 5h8a2.5 2.5 0 0 1 2.5 2.5v11A2.5 2.5 0 0 1 16 21H8a2.5 2.5 0 0 1-2.5-2.5v-11A2.5 2.5 0 0 1 8 5zM9.5 5V3.5h5V5',
  },
  search: { line: 'M4.5 11a6.5 6.5 0 1 0 13 0a6.5 6.5 0 1 0-13 0zM16 16l4.5 4.5' },
  settings: {
    line: 'M4 7h9.4M18.6 7H20M13.4 7a2.6 2.6 0 1 0 5.2 0a2.6 2.6 0 1 0-5.2 0zM4 17h1.4M10.6 17H20M5.4 17a2.6 2.6 0 1 0 5.2 0a2.6 2.6 0 1 0-5.2 0z',
  },
  order: { line: 'M4 7h16M7 12h10M10 17h4' },
  more: { solid: dot(12, 5) + dot(12, 12) + dot(12, 19) },
  /** Two rows of points, for something that can be dragged. */
  drag: {
    solid: dot(9, 5.5) + dot(9, 12) + dot(9, 18.5) + dot(15, 5.5) + dot(15, 12) + dot(15, 18.5),
  },
  /** To the whole screen, and back to the window. */
  whole: {
    line: 'M4.5 9V5.5a1 1 0 0 1 1-1H9M15 4.5h3.5a1 1 0 0 1 1 1V9M19.5 15v3.5a1 1 0 0 1-1 1H15M9 19.5H5.5a1 1 0 0 1-1-1V15',
  },
  window: {
    line: 'M9 4.5V8a1 1 0 0 1-1 1H4.5M19.5 9H16a1 1 0 0 1-1-1V4.5M15 19.5V16a1 1 0 0 1 1-1h3.5M4.5 15H8a1 1 0 0 1 1 1v3.5',
  },
  close: { line: 'M6 6l12 12M18 6 6 18' },
  back: { line: 'm15 5-7 7 7 7' },
  problem: {
    line: 'M3.5 12a8.5 8.5 0 1 0 17 0a8.5 8.5 0 1 0-17 0zM12 7.5v5',
    solid: 'M10.7 16.1a1.3 1.3 0 1 0 2.6 0a1.3 1.3 0 1 0-2.6 0z',
  },
  next: { line: 'm9 5 7 7-7 7' },
  up: { line: 'm5 15 7-7 7 7' },
  down: { line: 'm5 9 7 7 7-7' },
  outside: { line: 'M8 16 18 6M9.5 6H18v8.5' },
  play: { solid: 'M8 5.2v13.6a.8.8 0 0 0 1.2.7l11-6.8a.8.8 0 0 0 0-1.4l-11-6.8a.8.8 0 0 0-1.2.7z' },
  pause: { solid: 'M7.5 5h2.6v14H7.5zM13.9 5h2.6v14h-2.6z' },
  sound: {
    line: 'M4 9.5h3.5L12 5.5v13l-4.5-4H4zM15.5 9.2a4 4 0 0 1 0 5.6M18 6.7a7.5 7.5 0 0 1 0 10.6',
  },
  before: {
    line: 'M6 5v14',
    solid: 'M18.8 5.9v12.2a.7.7 0 0 1-1.1.6l-9.2-6.1a.7.7 0 0 1 0-1.2l9.2-6.1a.7.7 0 0 1 1.1.6z',
  },
  after: {
    line: 'M18 5v14',
    solid: 'M5.2 5.9v12.2a.7.7 0 0 0 1.1.6l9.2-6.1a.7.7 0 0 0 0-1.2L6.3 5.3a.7.7 0 0 0-1.1.6z',
  },
  heart: { line: HEART },
  heartFull: { line: HEART, solid: HEART },
  share: {
    line: 'M12 15V4M7.5 8.3 12 3.8l4.5 4.5M5 12.5v5A2.5 2.5 0 0 0 7.5 20h9a2.5 2.5 0 0 0 2.5-2.5v-5',
  },
  collections: {
    line: 'M6 10h12a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-6a2 2 0 0 1 2-2zM6 7h12M8 4h8',
  },
  folder: {
    line: 'M4 17V7a2 2 0 0 1 2-2h3.6l2 2.5H18a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z',
  },
  muted: { line: 'M4 9.5h3.5L12 5.5v13l-4.5-4H4zM16 9.7l4.6 4.6M20.6 9.7 16 14.3' },
} satisfies Record<string, Drawing>

export type IconName = keyof typeof ICONS
