import type { StatusFile } from '../../../modules/grabmux-engine'

type Save = (status: StatusFile) => Promise<string | null>

// Not in the store of the page, which can be loaded only after the backend has started.
let save: Save = () => Promise.resolve(null)

/** Told once by the start of the app, because only Android can do this. */
export const setSaveStatus = (use: Save): void => void (save = use)

export const saveStatus: Save = (status) => save(status)
