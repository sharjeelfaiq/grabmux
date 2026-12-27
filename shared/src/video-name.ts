import { z } from 'zod'

export const MAX_VIDEO_NAME = 300
/** What the user calls a video, in place of its title on the site. */
export const videoNameSchema = z.string().trim().min(1).max(MAX_VIDEO_NAME)

interface Named {
  /** On the site. */
  title: string
  quality: { name?: string | undefined }
}

/** What people see as its title. */
export const shownTitle = ({ title, quality }: Named): string => quality.name ?? title

/** Another name needs no other download, so two choices are the same without it. */
export const withoutName = <T extends object>(quality: T): T & { name: undefined } => ({
  ...quality,
  name: undefined,
})

/** The same with this title, for a list. The one of the site can still be searched for. */
export const withShownTitle = <T extends Named>(item: T): T & { siteTitle?: string } =>
  item.quality.name === undefined
    ? item
    : { ...item, title: item.quality.name, siteTitle: item.title }
