import type { SendState } from '@shared/api'
import { formatBytes } from '@shared/common/format-bytes'
import { dateInSentence } from '@shared/ui/common/date-text'
import { useHistoryStore } from '@shared/ui/saved/history-store'
import { MOST_SENT, useSendStore } from './send-store'
import { words } from '@shared/ui/common/words'

const videos = (count: number) => `${count} ${count === 1 ? 'video' : 'videos'}`

export const sendName = () => `Send to ${words.otherDevice}`

/** The videos that can be sent. Those that opened the panel are the first. */
export function useSendChoice() {
  const { chosen, choose, start, asked } = useSendStore()
  const first = new Set(asked)
  const items = useHistoryStore((state) => state.items) ?? []
  const there = items.filter(({ bytes }) => bytes !== null)
  const bytes = there.reduce((sum, item) => sum + (chosen.has(item.id) ? item.bytes! : 0), 0)
  return {
    items: [...there].sort((a, b) => Number(first.has(b.id)) - Number(first.has(a.id))),
    chosen,
    choose,
    note: `The videos go straight from this ${words.thisDevice} to your ${words.otherDevice}, encrypted and in your home network.${
      asked.length > MOST_SENT
        ? ` At most ${MOST_SENT} go at once, so the first ${MOST_SENT} are chosen.`
        : ''
    }`,
    size: chosen.size > 0 ? `${videos(chosen.size)}, ${formatBytes(bytes)}` : null,
    action: chosen.size > 0 ? `Send ${videos(chosen.size)}` : 'Only receive',
    start: () => void start(),
  }
}

/** What the user reads at each step, and what the buttons do. */
interface SendView {
  title: string
  text: string | null
  /** Each with its size. */
  list: { title: string; size: string }[]
  /** Null while nothing says how far it is. */
  percent: number | null
  isWaiting: boolean
  isProblem: boolean
  yes: string | null
  no: string | null
}

const listOf = (items: SendState['coming']) =>
  items.map(({ title, bytes }) => ({ title, size: formatBytes(bytes) }))

const doneText = ({ sent, received }: SendState): string =>
  [
    sent > 0 && `${videos(sent)} sent.`,
    received > 0 && `${videos(received)} received, now under Saved.`,
    sent + received === 0 && 'The two devices know each other now. Nothing was sent.',
  ]
    .filter(Boolean)
    .join(' ')

function movingText({ moving, problem }: SendState): string {
  if (problem) return problem
  if (!moving) return 'Checking the file'
  const { bytes, total, isComing } = moving
  return `${isComing ? 'Receiving' : 'Sending'}, ${formatBytes(bytes)} of ${formatBytes(total)}`
}

export function sendView(state: SendState): SendView {
  const { step, moving, problem } = state
  const device = state.device ?? `the ${words.otherDevice}`
  const view: SendView = {
    ...{ title: '', text: null, list: [], percent: null, yes: null, no: null },
    ...{ isWaiting: false, isProblem: false },
  }
  switch (step) {
    case 'connect':
      return {
        ...view,
        title: 'Connect to this PC?',
        text: `Its address in your network is ${device}. Say yes only if you have just read the code on the screen of your own PC.`,
        yes: 'Connect',
        no: 'No',
      }
    case 'looking':
      return { ...view, title: 'Looking for the PC', isWaiting: true }
    case 'compare':
      return {
        ...view,
        title: `Does ${device} show the same number?`,
        text: 'If not, another device may be in between. Then press No.',
        yes: 'Yes, the same',
        no: 'No',
      }
    case 'ask':
      return {
        ...view,
        title: `${device} wants to send you ${videos(state.coming.length)}`,
        list: listOf(state.coming),
        yes: `Save ${videos(state.coming.length)}`,
        no: 'No',
      }
    case 'wait':
      return {
        ...view,
        title: `Waiting for ${device}`,
        text: `Answer the question on the ${words.otherDevice}.`,
        list: listOf(state.going),
        isWaiting: true,
      }
    case 'moving':
      return {
        ...view,
        title: moving?.title ?? 'Almost there',
        text: movingText(state),
        percent: moving && (moving.bytes / moving.total) * 100,
        isWaiting: !moving,
      }
    case 'done':
      return { ...view, title: 'Done', text: doneText(state) }
    case 'failed':
      return { ...view, title: 'That did not work', text: problem, isProblem: true }
    default:
      return view
  }
}

/** The devices in Settings. */
export const DEVICES_NOTE =
  'Each has shown the same number as this one once. Without that, no device gets or sends anything.'
export const deviceLine = ({ addedAt }: { addedAt: number }): string =>
  `Paired ${dateInSentence(addedAt)}`
