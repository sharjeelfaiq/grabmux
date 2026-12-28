import { isMusic, type Site } from '@shared/facts/sites/sites'

/** The same text for a site that has tracks to hear in place of videos to watch. */
export const inWordsOf = (site: Site, text: string): string =>
  isMusic(site)
    ? text
        .replace(/\bvideo(?=s?\b)/g, 'track')
        .replace(/\bVideo(?=s?\b)/g, 'Track')
        .replace(/\bwatch(?= )/g, 'hear')
    : text

export const countVideos = (count: number, site: Site = 'youtube') =>
  inWordsOf(site, `${count} ${count === 1 ? 'video' : 'videos'}`)
