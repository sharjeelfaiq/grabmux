import type { Video } from '@shared/api'
import { linkOffer } from '@shared/ui/link-offer'
import { useSponsorLine } from '@shared/ui/sponsor-store'
import { useVideoStore } from '@shared/ui/video-store'
import { useEffect } from 'react'
import { Button } from '../ui/button'
import { Wrap } from '../ui/layout'
import { Status, Text } from '../ui/text'

/** The link says which part of the video it means. */
function OfferPart({ video }: { video: Video }) {
  const store = useVideoStore()
  const offer = linkOffer(store.link, video, store)
  if (!offer) return null
  return (
    <Wrap>
      <Text style={{ flex: 1 }}>{offer.text}</Text>
      <Button variant="plain" onPress={offer.choose}>
        {offer.action}
      </Button>
    </Wrap>
  )
}

/** What viewers have marked in this video, and what Grabmux does with it. */
function OfferSponsors({ video }: { video: Video }) {
  const { line, look } = useSponsorLine(video)
  useEffect(look)
  if (!line) return null
  return (
    <Wrap>
      <Status style={{ flex: 1 }}>{line.text}</Status>
      {line.action && (
        <Button variant="plain" onPress={line.choose}>
          {line.action}
        </Button>
      )}
    </Wrap>
  )
}

/** Below a video: what else can be done with this one. */
export const VideoOffers = ({ video }: { video: Video }) => (
  <>
    <OfferPart video={video} />
    <OfferSponsors video={video} />
  </>
)
