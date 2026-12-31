/** What the page Watch does without a button. docs/design/README.md has the touches of all pages. */
interface Ways {
  /** The line under Options that opens the list. */
  name: string
  ways: readonly { how: string; does: string }[]
}

const NEXT = 'Next or previous one'
/** The switch under Options that does the same as two fingers. */
export const FILL_SCREEN = 'Fill the screen'

/** The outer parts of the picture, where holding plays it fast. In the middle it opens the options. */
export const isEdge = (x: number, width: number): boolean => x < width * 0.28 || x > width * 0.72

export const KEYS_AND_MOUSE: Ways = {
  name: 'Keys and mouse',
  ways: [
    { how: 'Click, Space bar', does: 'Pause and play' },
    { how: 'Hold the left or right side', does: 'Twice as fast' },
    { how: 'Wheel, up and down arrows', does: NEXT },
    { how: 'Left and right arrows', does: '5 seconds back or on' },
    { how: 'Double click, F, F11', does: 'Whole screen' },
    { how: 'M', does: 'Sound off or on' },
    { how: 'H', does: 'Favourite' },
    { how: 'C', does: 'Subtitles off or on' },
    { how: 'Right click', does: 'Options' },
    { how: 'Esc, Alt and left arrow', does: 'Back' },
    { how: 'Ctrl and + or −', does: 'Everything larger or smaller' },
    { how: 'Ctrl and 0', does: 'Normal size' },
  ],
}

export const TOUCHES: Ways = {
  name: 'Touches',
  ways: [
    { how: 'Tap', does: 'Pause and play' },
    { how: 'Tap twice', does: 'Add to favourites' },
    { how: 'Two fingers apart or together', does: 'Fill the screen, or the whole picture' },
    { how: 'Hold the left or right side', does: 'Twice as fast' },
    { how: 'Hold the middle', does: 'Options' },
    { how: 'Swipe up or down', does: NEXT },
    { how: 'Drag along the line', does: 'Another place in the video' },
  ],
}
