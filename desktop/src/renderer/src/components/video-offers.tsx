import { useEffect } from 'react'
import type { Video } from '@shared/api'
import { linkOffer } from '@shared/ui/sites/link-offer'
import { useSponsorLine } from '@shared/ui/parts/sponsor-store'
import { useVideoStore } from '@shared/ui/video/video-store'
import { READ_TEXT, TEXT_OFFER, useVideoTextStore } from '@shared/ui/text/video-text-store'
import { Button } from '@/components/ui/button'

interface OfferProps {
  text: string
  action?: string
  choose: () => void
}

const Offer = ({ text, action, choose }: OfferProps) => (
  <div className="flex items-center justify-between gap-3">
    <p>{text}</p>
    {action && (
      <Button className="shrink-0" onClick={choose}>
        {action}
      </Button>
    )}
  </div>
)

/** The link says which part of the video it means. */
function OfferPart({ video }: { video: Video }) {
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
      <div role="status">
        <Offer {...line} />
      </div>
    )
  )
}

/** What is said can be read without saving anything. */
function OfferText({ video: { id, title, subtitles } }: { video: Video }) {
  const show = useVideoTextStore((state) => state.show)
  if (subtitles.length === 0) return null
  return <Offer text={TEXT_OFFER} action={READ_TEXT} choose={() => show({ videoId: id, title })} />
}

/** Below a video: what else can be done with this one. */
export const VideoOffers = ({ video }: { video: Video }) => (
  <>
    <OfferPart video={video} />
    <OfferSponsors video={video} />
    <OfferText video={video} />
  </>
)
