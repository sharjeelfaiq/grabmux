import { textHas, wantedIn } from '@shared/facts/search/find-words'
import { wordsIn } from '@shared/facts/search/search'
import { checkAnyLink } from '@shared/facts/sites/untested-link'
import { linkTo } from '@shared/facts/sites/video-link'
import type { Outside } from '../outside/outside'
import type { AiRules } from './ai-rules'
import { Refusal } from './refusal'
import { seen, strange } from './strangers'

const MOST_PLACES = 20
const NOT_EXACT =
  'Only a part of this video was saved, and Grabmux does not know which one. So the time is that of the saved file.'

interface AiPlace {
  title: string
  link: string
  where: 'title' | 'said' | 'below'
  /** Only where something is said. */
  seconds: number | null
  /** Null if only the title has the words. */
  text: string | null
  isAutomatic: boolean
}

/** One letter alone would list nearly everything. In some languages it is a word. */
const saysSomething = (word: string) => word.length > 1 || /[^\0-\x7f]/.test(word)

/** Looks into the saved videos for AI apps. It only reads, and asks no site. */
export class AiSaved {
  constructor(
    private readonly outside: Outside,
    private readonly rules: AiRules,
  ) {}

  search(typed: string) {
    this.rules.checkSavedAllowed()
    const words = wordsIn(seen(typed))
    if (!words || !wantedIn(words).some(saysSomething)) {
      throw new Refusal('Search with at least one word, and up to 200 characters.', 'wrong-use')
    }
    const found = this.outside.around.backend.findSaved(words, Infinity)
    const aboutOf = ({ title, videoId }: (typeof found)[number]) => {
      return { title: strange(title), link: linkTo(videoId) }
    }
    const nowhere = { seconds: null, text: null, isAutomatic: false }
    const isIn = textHas(words)
    const said = found.flatMap((video): AiPlace[] => {
      const { title, isAutomatic, places } = video
      const about = aboutOf(video)
      if (places.length === 0) {
        return isIn(title) ? [{ ...about, where: 'title', ...nowhere }] : []
      }
      return places.map(({ seconds, text }) => {
        return { ...about, where: 'said', seconds, text: seen(text), isAutomatic }
      })
    })
    // They come last, because they are often advertising.
    const others = found.flatMap((video): AiPlace[] =>
      video.below === null
        ? []
        : [{ ...aboutOf(video), where: 'below', ...nowhere, text: seen(video.below) }],
    )
    const all = [...said, ...others]
    const places = all.slice(0, MOST_PLACES)
    const uncounted = found.reduce((sum, { more }) => sum + more, 0)
    this.rules.note('find', words)
    return { places, more: all.length - places.length + uncounted }
  }

  /** The picture is a JPEG in base64. */
  async look({ link, seconds }: { link: string; seconds: number }) {
    this.rules.checkSavedAllowed()
    const checked = checkAnyLink(link)
    if (!checked.ok) throw new Refusal(checked.message, 'wrong-link')
    this.rules.countLook()
    const reply = await this.outside.around.backend.pictureAt(checked.id, seconds)
    if (!reply.ok) throw new Refusal(reply.message, 'no-picture')
    const { title, jpeg, isExact } = reply
    this.rules.note('look', title)
    return {
      picture: Buffer.from(jpeg).toString('base64'),
      output: { title: strange(title), seconds, note: isExact ? null : NOT_EXACT },
    }
  }
}
