export type NotAVideo =
  'playlist' | 'channel' | 'list' | 'live' | 'story' | 'drama' | 'sold' | 'private' | 'no-video'
/** What a link of a site points to: a video, by the name that linkOnSite understands, or not. */
export type Target = { id: string } | { problem: NotAVideo }

export interface SiteLinks {
  hosts: RegExp
  read: (url: URL, parts: string[]) => Target
  /** The address of a video. It never has the parts that tell the site who shared a link. */
  link: (id: string) => string
}

export const problem = (problem: NotAVideo): Target => ({ problem })
export const video = (id: string | null | undefined, form: RegExp, prefix = ''): Target =>
  id && form.test(id) ? { id: prefix + id } : problem('no-video')
