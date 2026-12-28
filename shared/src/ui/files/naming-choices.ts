import type { Settings } from '@shared/api'
import { foldersFor, nameOf, type Naming } from '@shared/facts/files/naming'

export const FILE_NAMES: { value: Naming['fileName']; label: string }[] = [
  { value: 'title', label: 'Title' },
  { value: 'channel', label: 'Channel and title' },
  { value: 'date', label: 'Date and title' },
]
export const FILE_DATES: { value: Naming['fileDate']; label: string }[] = [
  { value: 'saved', label: 'Day of the download' },
  { value: 'published', label: 'Day it was published' },
]

const SAMPLE = {
  id: 'aqz-KE-bpKQ',
  title: 'Big Buck Bunny',
  channel: 'Blender',
  publishedOn: '2014-11-10',
}

/** How a single video would be saved with these settings. */
export function nameExample(settings: Settings): string {
  const name = nameOf(SAMPLE, settings.fileName)
  const file = `${name}${settings.idInName ? ` [${SAMPLE.id}]` : ''}.mp4`
  return `Example: ${[...foldersFor(SAMPLE, settings), file].join(' > ')}`
}

export const NAMES_NOTE = 'For videos that you save from now on. Files keep the names they have.'

/** What can be turned on and off, in this order. */
export const NAMING_SWITCHES = [
  {
    setting: 'idInName',
    name: 'ID in the file name',
    note: 'The ID says which video it is. Without it, files with the same title get a number.',
  },
  { setting: 'siteFolders', name: 'Folder for each site', note: undefined },
  { setting: 'channelFolders', name: 'Folder for each channel', note: undefined },
  {
    setting: 'listFolders',
    name: 'Folder for each list',
    note: 'For a playlist, channel or profile that you add as a whole. It takes the place of the folder for the channel.',
  },
  {
    setting: 'shortAlbumNames',
    name: 'Short names in albums',
    note: 'A song of an album that you add as a whole is saved like "03 Song", without the channel and the ID.',
  },
] as const satisfies { setting: keyof Naming; name: string; note?: string }[]
