import { useEffect } from 'react'
import type { Video } from '@shared/api'
import { linkOffer } from '@shared/ui/sites/link-offer'
import { useSponsorLine } from '@shared/ui/parts/sponsor-store'
import { useVideoStore } from '@shared/ui/video/video-store'
import { READ_TEXT, TEXT_OFFER, useVideoTextStore } from '@shared/ui/text/video-text-store'
import { RowBox } from '@/ui/rows/block'
import { Button } from '@/ui/button'

interface OfferProps {
  text: string
  action?: string
  choose: () => void
}

const Offer = ({ text, action, choose }: OfferProps) => (
  <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
    <p className="min-w-0 flex-1 basis-44">{text}</p>
    {action && (
      <Button variant="plain" className="-mr-3" onClick={choose}>
        {action}
      </Button>
    )}
  </div>
)

/** The link says which part of the video it means. */
export function OfferPart({ video }: { video: Video }) {
  const store = useVideoStore()
  const offer = linkOffer(store.link, video, store)
  return offer && <Offer {...offer} />
}

/** What viewers have marked in this video, and what Grabmux does with it. */
function OfferSponsors({ video }: { video: Video }) {
  const { line, look } = useSponsorLine(video)
  useEffect(look)
  return (
    line && (
      <RowBox className="py-1">
        <div role="status">
          <Offer {...line} />
        </div>
      </RowBox>
    )
  )
}

/** What is said can be read without saving anything. */
function OfferText({ video: { id, title, subtitles } }: { video: Video }) {
  const show = useVideoTextStore((state) => state.show)
  if (subtitles.length === 0) return null
  return (
    <RowBox className="py-1">
      <Offer text={TEXT_OFFER} action={READ_TEXT} choose={() => show({ videoId: id, title })} />
    </RowBox>
  )
}

/** Rows below the choices: what else can be done with this one. */
export const VideoOffers = ({ video }: { video: Video }) => (
  <>
    <OfferSponsors video={video} />
    <OfferText video={video} />
  </>
)
