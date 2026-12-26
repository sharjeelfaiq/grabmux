// Without zod, because the preload script of the desktop app cannot load any package.

export const DOWNLOAD_EVENT = 'download:event'
export const QUEUE_EVENT = 'queue:event'
/** Sent when 'link:take' has a new answer. */
export const LINK_EVENT = 'link:waiting'
/** Sent when the user clicked a notification. */
export const PAGE_EVENT = 'page:open'
/** Sent when the window has to play a sound. */
export const SOUND_EVENT = 'sound:play'
