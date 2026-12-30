import { problem, video, type SiteLinks, type Target } from './link-parts'

const VIMEO_ID = /^\d{1,15}$/
/** Opens a video that is not listed anywhere. Vimeo puts it into the link that its owner shares. */
const VIMEO_KEY = /^[0-9a-f]{6,40}$/
/** The addresses of Vimeo that are not the page of a person. */
const VIMEO_PAGES =
  /^(|watch|search|categories|features|solutions|upgrade|log_in|join|help|blog|about|privacy|terms|settings|home|library|stock|watchlater|create|enterprise|customers|event)$/

const vimeoVideo = (id: string | undefined, key: string | null | undefined): Target =>
  video(key && VIMEO_KEY.test(key) && id && VIMEO_ID.test(id) ? `${id}-${key}` : id, /^\d+(-\w+)?$/)

function readVimeo(url: URL, parts: string[]): Target {
  const [first = '', second = '', third, fourth] = parts
  const key = url.searchParams.get('h')
  if (/^player\./i.test(url.hostname)) {
    return first === 'video' ? vimeoVideo(second, key) : problem('no-video')
  }
  if (VIMEO_ID.test(first)) return vimeoVideo(first, second || key)
  switch (first) {
    case 'ondemand':
      return problem('sold')
    case 'event':
      return problem('live')
    case 'channels':
      return !third || third === 'videos' ? problem('playlist') : video(third, VIMEO_ID)
    case 'groups':
    case 'album':
    case 'showcase':
      return /^videos?$/.test(third ?? '') && fourth ? video(fourth, VIMEO_ID) : problem('playlist')
  }
  return problem(VIMEO_PAGES.test(first) ? 'no-video' : 'channel')
}

const DAILYMOTION_ID = /^x[0-9a-z]{3,20}$/i
/** Those that a site makes for a video that only people with this link may watch. */
const PRIVATE_ID = /^k[0-9a-zA-Z]{10,30}$/
const DAILYMOTION_PAGES =
  /^(|search|signin|register|library|feed|following|trending|topic|channel|partner|legal|about|settings|explore|hub)$/

/** The title can stand after the ID, like "x9abcde_red-kites". */
function dailymotionVideo(name: string | null | undefined): Target {
  const [id] = name?.split('_') ?? []
  return id && PRIVATE_ID.test(id) ? problem('private') : video(id, DAILYMOTION_ID)
}

function readDailymotion(url: URL, parts: string[]): Target {
  const [first = ''] = parts
  if (/dai\.ly$/i.test(url.hostname)) return dailymotionVideo(first)
  // Players on other pages, whose address can have a language or "embed" first.
  if (first.startsWith('player')) return dailymotionVideo(url.searchParams.get('video'))
  const at = parts.indexOf('video')
  if (at >= 0) return dailymotionVideo(parts[at + 1])
  if (first === 'playlist') return problem('playlist')
  return problem(DAILYMOTION_PAGES.test(first) ? 'no-video' : 'channel')
}

/** Sites that are made for longer videos, beside YouTube. */
export const VIDEO_SITE_LINKS = {
  vimeo: {
    hosts: /^((www|player)\.)?vimeo\.com$/,
    read: readVimeo,
    link: (id) => `https://vimeo.com/${id.replace('-', '/')}`,
  },
  dailymotion: {
    hosts: /^((www|geo|touch)\.)?dailymotion\.[a-z]{2,3}$|^(www\.)?dai\.ly$/,
    read: readDailymotion,
    link: (id) => `https://www.dailymotion.com/video/${id}`,
  },
} satisfies Record<string, SiteLinks>
