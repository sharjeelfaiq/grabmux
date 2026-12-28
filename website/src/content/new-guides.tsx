import type { ReactNode } from 'react'
import { MAX_PLANNED } from '@app/facts/live/planned'
import { Bullets, Steps, TextLink } from '@/components/parts'
import { hasSites, isBothNew, ONLY_PC } from '@/lib/site'

export interface Guide {
  id: string
  name: string
  content: ReactNode
}

/** Functions since Windows 1.6.0 and Android 1.1.0. */
const LISTS_AND_MORE: Guide[] = [
  {
    id: 'lists',
    name: 'Save a playlist or a channel',
    content: (
      <>
        <p>
          Paste the link of the playlist or channel. Tick the videos you want, or find them by date,
          length or words. Then choose “Download” or “Add to queue”.{ONLY_PC}
        </p>
        <Bullets>
          <li>The videos get a folder of their own, and Grabmux marks what you saved before.</li>
          <li>With “Keep this list”, you can later get only its new videos.</li>
          <li>
            A long list means many requests to YouTube, and that can lead to its{' '}
            <TextLink href="/help/bot-check">bot check</TextLink>. The queue then stops and keeps
            the videos that are left.
          </li>
        </Bullets>
      </>
    ),
  },
  {
    id: 'part',
    name: 'Save only a part of a video',
    content: (
      <>
        <p>
          Open “Save only a part” and set a start and an end, or take single chapters. The cut can
          begin a few seconds early, because the video is not converted.{ONLY_PC}
        </p>
        <p>
          “Cut to the exact second” converts the video. That takes longer, and the picture is not
          exactly the original any more.
        </p>
      </>
    ),
  },
  {
    id: 'streams',
    name: 'Record a live stream',
    content: (
      <>
        <p>
          Paste the link while the stream is running and choose “Record from now”. What was shown
          before is not in the file. “Stop and save” ends the recording.{ONLY_PC}
        </p>
        <p>
          Grabmux can also wait for up to {MAX_PLANNED} planned streams on YouTube. Choose “Wait and
          record” and leave Grabmux open{isBothNew && ' on a PC'}.
          {isBothNew &&
            ' On a phone, an alarm wakes it. Android 15 and newer allow about 6 hours of recording a day while Grabmux is not on the screen.'}
        </p>
      </>
    ),
  },
]

const STATUSES: Guide = {
  id: 'statuses',
  name: 'Save WhatsApp statuses on a phone',
  content: (
    <>
      <p>
        WhatsApp keeps the photos and videos of statuses that you have watched on your phone for
        about 24 hours. Grabmux can copy them. This works only on Android.
      </p>
      <Steps>
        <li>Watch the status in WhatsApp.</li>
        <li>
          Open Grabmux and choose “Statuses” at the top. The button is there only if WhatsApp is on
          the phone.
        </li>
        <li>
          The first time, press “Choose the folder”. Android opens the right one. Allow Grabmux to
          read it.
        </li>
        <li>
          Tap a status to see it large, and press “Save” there. To save several, tap their circles
          or hold one of them, then press “Save”.
        </li>
      </Steps>
      <p>
        Ask the person who posted it before you share it with others. An update of WhatsApp can move
        the folder, and then this stops until Grabmux has an update too. Grabmux does not belong to
        WhatsApp, and WhatsApp has not approved it.
      </p>
    </>
  ),
}

export const NEW_GUIDES = [...(hasSites ? LISTS_AND_MORE : []), ...(isBothNew ? [STATUSES] : [])]
