import type { Video } from '@shared/api'
import { linkOffer } from '@shared/ui/sites/link-offer'
import { useSponsorLine } from '@shared/ui/parts/sponsor-store'
import { useVideoStore } from '@shared/ui/video/video-store'
import { READ_TEXT, TEXT_OFFER, useVideoTextStore } from '@shared/ui/text/video-text-store'
import { useEffect } from 'react'
import { Button } from '../../ui/button'
import { Wrap } from '../../ui/layout'
import { RowBox } from '../../ui/rows/group'
import { LineButton } from '../../ui/rows/line-button'
import { Status } from '../../ui/text'

interface OfferProps {
  children: string
  action?: string | undefined
  onPress: () => void
}

/** One sentence, and the button for it. With large text it goes below. */
export const Offer = ({ children, action, onPress }: OfferProps) => (
  <Wrap>
    <Status style={{ flexGrow: 1, flexShrink: 1, flexBasis: 180 }}>{children}</Status>
    {action && (
      <Button variant="plain" onPress={onPress}>
        {action}
      </Button>
    )}
  </Wrap>
)

/** The link says which part of the video it means. */
export function OfferPart({ video }: { video: Video }) {
  const store = useVideoStore()
  const offer = linkOffer(store.link, video, store)
  if (!offer) return null
  return (
    <Offer action={offer.action} onPress={offer.choose}>
      {offer.text}
    </Offer>
  )
}

/** What viewers have marked in this video, and what Grabmux does with it. */
function OfferSponsors({ video }: { video: Video }) {
  const { line, look } = useSponsorLine(video)
  useEffect(look)
  if (!line) return null
  return (
    <RowBox>
      <Offer action={line.action} onPress={line.choose}>
        {line.text}
      </Offer>
    </RowBox>
  )
}

/** What is said can be read without saving anything. */
function OfferText({ video: { id, title, subtitles } }: { video: Video }) {
  const show = useVideoTextStore((state) => state.show)
  if (subtitles.length === 0) return null
  return (
    <LineButton
      name={READ_TEXT}
      value={TEXT_OFFER}
      label={READ_TEXT}
      onPress={() => show({ videoId: id, title })}
    />
  )
}

/** Rows below Options: what else can be done with this video. Their answers come later, and move nothing above them. */
export const VideoOffers = ({ video }: { video: Video }) => (
  <>
    <OfferText video={video} />
    <OfferSponsors video={video} />
  </>
)
