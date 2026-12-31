/** Only for the page of the Windows app, to play what was saved. */
export const WATCH_SCHEME = 'saved'
/** A notification sound of Windows, by its name. */
export const soundAddress = (name: string): string =>
  `${WATCH_SCHEME}://windows/${encodeURIComponent(name)}`
export const watchAddress = (id: number, index: number): string =>
  `${WATCH_SCHEME}://grabmux/${id}/${index}`
