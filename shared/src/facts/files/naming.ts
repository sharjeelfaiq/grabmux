import type { Settings } from '@shared/api'
import { nameOfSite, siteOf } from '@shared/facts/sites/sites'

/** How saved files are named and sorted. */
export type Naming = Pick<
  Settings,
  | 'fileName'
  | 'idInName'
  | 'fileDate'
  | 'siteFolders'
  | 'channelFolders'
  | 'listFolders'
  | 'shortAlbumNames'
>

/** Until the user wants something else. */
export const USUAL_NAMING: Naming = {
  fileName: 'title',
  idInName: true,
  fileDate: 'saved',
  siteFolders: false,
  channelFolders: false,
  listFolders: true,
  shortAlbumNames: false,
}

interface NamedVideo {
  id: string
  title: string
  channel?: string | null
  /** Like 2026-12-25. */
  publishedOn?: string | null
}

/** The name before the ID. What the site does not tell is left out. */
export function nameOf({ title, channel, publishedOn }: NamedVideo, kind: Naming['fileName']) {
  if (kind === 'channel' && channel) return `${channel} - ${title}`
  if (kind === 'date' && publishedOn) return `${publishedOn} ${title}`
  return title
}

/** The folders inside the save folder, each one inside the one before it. */
export function foldersFor({ id, channel }: NamedVideo, naming: Naming, list?: string): string[] {
  const inner = (naming.listFolders && list) || (naming.channelFolders && channel) || null
  return [naming.siteFolders && nameOfSite(siteOf(id)), inner].filter(
    (name) => typeof name === 'string',
  )
}
