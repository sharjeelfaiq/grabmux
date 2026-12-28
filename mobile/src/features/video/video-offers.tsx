import type { Video } from '@shared/api'
import { linkOffer } from '@shared/ui/sites/link-offer'
import { useSponsorLine } from '@shared/ui/parts/sponsor-store'
import { useVideoStore } from '@shared/ui/video/video-store'
import { READ_TEXT, TEXT_OFFER, useVideoTextStore } from '@shared/ui/text/video-text-store'
import { useEffect } from 'react'
import { Button } from '../../ui/button'
import { Wrap } from '../../ui/layout'
import { Status, Text } from '../../ui/text'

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

/** What is said can be read without saving anything. */
function OfferText({ video: { id, title, subtitles } }: { video: Video }) {
  const show = useVideoTextStore((state) => state.show)
  if (subtitles.length === 0) return null
  return (
    <Wrap>
      <Text style={{ flex: 1 }}>{TEXT_OFFER}</Text>
      <Button variant="plain" onPress={() => show({ videoId: id, title })}>
        {READ_TEXT}
      </Button>
    </Wrap>
  )
}

/** Below a video: what else can be done with this one. */
export const VideoOffers = ({ video }: { video: Video }) => (
  <>
    <OfferPart video={video} />
    <OfferSponsors video={video} />
    <OfferText video={video} />
  </>
)
