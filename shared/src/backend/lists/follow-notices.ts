import { countVideos } from '@shared/common/count-videos'
import { MOST_GB_A_DAY } from '@shared/facts/lists/follow'
import { nameOfSite, type Site } from '@shared/facts/sites/sites'
import type { Notice } from '@shared/backend/app/notices'

const NEEDS_USER = { page: 'queue', moment: 'A followed list needs the user' } as const

const savedText = (count: number): string =>
  `${count} new ${count === 1 ? 'video was' : 'videos were'} saved`

/** The queue has saved this many new videos of followed lists, and others beside them. */
export function savedNotice(
  count: number,
  titles: readonly string[],
  { saved, failed }: { saved: number; failed: number },
): Notice {
  const from = titles.length > 3 ? `${titles.length} lists` : titles.join(', ')
  const others = saved > count && `${countVideos(saved)} saved in all`
  const left = failed > 0 && `${failed} not saved`
  return {
    title: savedText(count),
    body: [`From ${from}`, others, left].filter(Boolean).join('. '),
    page: 'queue',
    moment: failed > 0 ? 'The queue ended, and some were not saved' : 'The whole queue was saved',
  }
}

/** The day has no room for these any more. */
export function fullNotice(count: number, waiting: number): Notice {
  const wait = `${waiting} new ${waiting === 1 ? 'video waits' : 'videos wait'} for you`
  return {
    title: count > 0 ? `${savedText(count)}, ${waiting} left` : wait,
    body: `Grabmux saves up to ${MOST_GB_A_DAY} GB a day by itself. Start the rest if you want it.`,
    ...NEEDS_USER,
  }
}

export const tooManyNotice = (title: string, count: number): Notice => ({
  title: `${title} has ${count} new videos`,
  body: 'Choose which ones to save. Until then, Grabmux waits with this list.',
  ...NEEDS_USER,
})

export const stoppedNotice = (site: Site): Notice => ({
  title: `Grabmux stopped looking on ${nameOfSite(site)}`,
  body: 'It asked for proof that you are not a bot. Your lists wait until you check them again.',
  ...NEEDS_USER,
})
