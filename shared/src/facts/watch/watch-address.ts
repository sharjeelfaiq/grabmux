/** Only for the page of the Windows app, to play what was saved. */
export const WATCH_SCHEME = 'saved'
export const watchAddress = (id: number, index: number): string =>
  `${WATCH_SCHEME}://grabmux/${id}/${index}`
