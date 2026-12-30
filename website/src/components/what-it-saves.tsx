import { Mark } from '@/components/guide-parts'
import type { FunctionName } from '@/lib/functions'
import { forNow, has } from '@/lib/site'

/** A piece of a bar: where it begins, how wide it is, and whether it ends up in the file. */
type Piece = [from: number, width: number, isKept: boolean]

interface Kind {
  name: string
  text: string
  path: string
  needs: FunctionName
  /** The upper bar is the picture and the lower one the sound. */
  picture: Piece[]
  sound: Piece[]
  /** The words below both, or the tiles of statuses. */
  form?: 'words' | 'tiles'
}

const all = (pieces: Piece[]) => ({ picture: pieces, sound: pieces })

const KINDS: Kind[] = [
  {
    name: 'The whole video',
    text: 'Best quality, or a smaller one. Picture and sound stay exactly as the site sent them.',
    path: '/docs/quality-and-format',
    needs: 'quality',
    ...all([[0, 240, true]]),
  },
  {
    name: 'Only the sound',
    text: 'In its original format, as M4A or as MP3.',
    path: '/docs/only-the-sound',
    needs: 'quality',
    picture: [[0, 240, false]],
    sound: [[0, 240, true]],
  },
  {
    name: 'A part of it',
    text: 'From one time to another, or single chapters.',
    path: '/docs/part-of-a-video',
    needs: 'part',
    ...all([
      [0, 68, false],
      [72, 86, true],
      [162, 78, false],
    ]),
  },
  {
    name: 'A playlist or a channel',
    text: 'Tick the videos you want. Later, get only the new ones.',
    path: '/docs/playlists-and-channels',
    needs: 'lists',
    ...all([
      [0, 57, true],
      [61, 57, true],
      [122, 57, false],
      [183, 57, true],
    ]),
  },
  {
    name: 'A live stream',
    text: 'From now until you stop it, from YouTube, Twitch, Kick, TikTok and Facebook.',
    path: '/docs/live-streams',
    needs: 'streams',
    ...all([
      [0, 92, false],
      [96, 144, true],
    ]),
  },
  {
    name: 'Subtitles',
    text: 'In the languages you choose, beside the video or inside it.',
    path: '/docs/subtitles',
    needs: 'subtitles',
    ...all([[0, 240, false]]),
    form: 'words',
  },
  {
    name: 'WhatsApp statuses',
    text: 'Photos and videos that you have already seen there. Only on Android.',
    path: '/docs/whatsapp-statuses',
    needs: 'statuses',
    picture: [
      [0, 26, true],
      [31, 26, true],
      [62, 26, false],
      [93, 26, false],
    ],
    sound: [],
    form: 'tiles',
  },
  {
    name: 'The photos of a post',
    text: 'All of them, or only those that you tick, in their best size.',
    path: '/docs/photos-of-posts',
    needs: 'photos',
    picture: [
      [0, 44, true],
      [49, 44, false],
      [98, 44, true],
    ],
    sound: [],
    form: 'tiles',
  },
]

const WORDS: Piece[] = [
  [14, 58, true],
  [78, 38, true],
  [122, 74, true],
]

const Bar = ({ pieces, y, height }: { pieces: Piece[]; y: number; height: number }) =>
  pieces.map(([x, width, isKept]) => (
    <rect
      key={x}
      x={x}
      y={y}
      width={width}
      height={height}
      rx="3"
      className={isKept ? 'kept' : undefined}
    />
  ))

function Drawing({ picture, sound, form }: Kind) {
  return (
    <svg viewBox="0 0 240 44" aria-hidden="true">
      {form === 'tiles' ? (
        <Bar pieces={picture} y={0} height={44} />
      ) : form === 'words' ? (
        <>
          <Bar pieces={picture} y={0} height={18} />
          <Bar pieces={sound} y={22} height={7} />
          <Bar pieces={WORDS} y={33} height={11} />
        </>
      ) : (
        <>
          <Bar pieces={picture} y={0} height={28} />
          <Bar pieces={sound} y={33} height={11} />
        </>
      )}
    </svg>
  )
}

/** What ends up in the file, drawn as picture and sound. Each line leads to its guide. */
export function WhatItSaves() {
  return (
    <section className="saves wrap">
      <h2>What you can save</h2>
      <p className="key">
        The upper bar is the picture and the lower one the sound. Yellow is what you get.
      </p>
      <ul>
        {KINDS.filter(({ needs }) => has(needs)).map((kind) => (
          <li key={kind.name}>
            <a href={kind.path}>
              <Drawing {...kind} />
              <strong>
                {kind.name}
                <Mark of={kind.needs} />
              </strong>
              <span className="soft">
                {kind.text}
                {forNow(kind.needs)}
              </span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  )
}
