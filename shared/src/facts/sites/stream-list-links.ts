import type { ListLink } from '@shared/facts/lists/list-link'

const NAME = /^[\w-]{1,60}$/
/** The parts of a channel's recordings that Twitch has pages for. */
const TWITCH_PARTS = /^(archives|highlights|uploads)$/

/** The recordings of a channel, its clips, or some that somebody put together. */
export function twitchListIn({ searchParams }: URL, names: string[]): ListLink | undefined {
  const [first = '', second = ''] = names
  if (!NAME.test(first)) return undefined
  const site = 'https://www.twitch.tv'
  if (first === 'collections') {
    if (!NAME.test(second)) return undefined
    const name = `collections/${second}`
    return { kind: 'collection', id: `twitch:${name}`, url: `${site}/${name}` }
  }
  const name = first.toLowerCase()
  const filter = searchParams.get('filter') ?? ''
  if (second === 'clips' || filter === 'clips') {
    // Twitch orders them only by how often they were watched.
    return {
      kind: 'collection',
      id: `twitch:${name}/clips`,
      url: `${site}/${name}/clips?range=all`,
    }
  }
  const part = TWITCH_PARTS.test(filter) ? filter : undefined
  return {
    kind: 'profile',
    id: `twitch:${name}${part ? `/${part}` : ''}`,
    url: `${site}/${name}/videos?filter=${part ?? 'all'}&sort=time`,
  }
}

export function kickListIn(names: string[]): ListLink | undefined {
  const [first = '', second] = names
  if (!NAME.test(first)) return undefined
  const name = first.toLowerCase()
  const page = `https://kick.com/${name}`
  return second === 'clips'
    ? { kind: 'profile', id: `kick:${name}/clips`, url: `${page}/clips?sort=date&range=all` }
    : { kind: 'profile', id: `kick:${name}`, url: `${page}/videos` }
}

/** Popular channels have many thousands of clips, on pages of twenty. */
export const MOST_CLIPS = 1000
export const isClips = (listId: string): boolean => /^(twitch|kick):.+\/clips$/.test(listId)

/** What someone has to know who opens the page of a channel. */
export function noteOfStreams(listId: string, count: number): string | null {
  if (!/^(twitch|kick):/.test(listId) || listId.startsWith('twitch:collections/')) return null
  if (!isClips(listId)) return 'To record a stream while it runs, paste the link of the channel.'
  const which = listId.startsWith('kick:') ? 'newest' : 'most watched'
  return count >= MOST_CLIPS ? `Only the ${MOST_CLIPS} ${which} clips are listed.` : null
}
