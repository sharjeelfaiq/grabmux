import type { Video } from '@shared/api'
import { listBeside } from '@shared/facts/lists/list-link'
import { formatDuration } from '@shared/common/format-duration'
import { useIsCopiedLink } from '@shared/ui/sites/copied-link'
import { videoFacts } from '@shared/ui/video/video-facts'
import { useVideoStore } from '@shared/ui/video/video-store'
import type { ReactNode } from 'react'
import { useWindowDimensions, View } from 'react-native'
import { useTravelPlace } from '../features/downloads/travelling-picture'
import { SavedBefore } from '../features/saved/saved-before'
import { BackToResults, closePanel } from '../features/video/panel-parts'
import { Offer } from '../features/video/video-offers'
import { TopPicture } from '../ui/above/pull-line'
import { SHEET_WIDTH } from '../ui/above/sheet-room'
import { CloseOnPicture, IconButton } from '../ui/icon'
import { Frame, LargeImage, Tag, useLargePicture } from '../ui/picture'
import { WaitingLine } from '../ui/progress'
import { Heading, Status, Text } from '../ui/text'

/** A phone on its side has room for the choices only beside a small picture. */
export const useIsLow = () => useWindowDimensions().height < 500

interface HeadProps {
  /** Null while nobody knows which video a link means. */
  videoId: string | null
  thumbnailUrl: string | null
  title: string
  /** Below the title. */
  children: ReactNode
  /** In a corner of the picture. */
  tag?: string | null
  isWaiting?: boolean
}

/** The picture and the title at the top of the panel, which have the same places before and after the answer. */
function Head({ videoId, thumbnailUrl, title, children, tag, isWaiting = false }: HeadProps) {
  const picture = useLargePicture(videoId, thumbnailUrl)
  const { view } = useTravelPlace(videoId ?? '', 'panel', picture.url)
  const { width, height } = useWindowDimensions()
  const room = Math.min(width, SHEET_WIDTH)
  const isLow = useIsLow()
  const about = (
    <View style={{ flexShrink: 1, flexGrow: 1 }}>
      <Heading numberOfLines={3}>{title}</Heading>
      {children}
    </View>
  )
  const frame = (
    <Frame
      ref={view}
      hasPicture={isWaiting || picture.url !== null}
      style={
        isLow ? { width: 150 } : { height: Math.min((room * 9) / 16, height * 0.3), ...TO_EDGE }
      }
    >
      <LargeImage picture={picture} />
      {tag && <Tag style={{ right: 12, bottom: 10 }}>{tag}</Tag>}
      {isWaiting && (
        <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0 }}>
          <WaitingLine />
        </View>
      )}
      {!isLow && <CloseOnPicture onPress={closePanel} />}
    </Frame>
  )
  if (!isLow) {
    return (
      <View style={{ gap: 14 }}>
        <TopPicture>{frame}</TopPicture>
        {about}
      </View>
    )
  }
  return (
    <View style={{ flexDirection: 'row', gap: 12 }}>
      {frame}
      {about}
      <IconButton name="close" label="Close" onPress={closePanel} style={{ marginRight: -12 }} />
    </View>
  )
}

/** The corners of the sheet are enough. */
const TO_EDGE = { aspectRatio: undefined, borderRadius: 0 }

export function VideoHead({ video }: { video: Video }) {
  const { id, title, thumbnailUrl, durationSeconds, isLive } = video
  const length = durationSeconds !== null ? formatDuration(durationSeconds) : null
  return (
    <Head {...{ videoId: id, title, thumbnailUrl }} tag={isLive ? 'Live now' : length}>
      <Text size="small" tone="muted">
        {videoFacts(video)}
      </Text>
    </Head>
  )
}

interface WaitingHeadProps {
  videoId: string | null
  title: string
  note: string
}

/** What happens now stands where the title will be. */
export const WaitingHead = ({ videoId, title, note }: WaitingHeadProps) => (
  <Head {...{ videoId, title }} thumbnailUrl={null} isWaiting>
    <Status size="small" tone="muted">
      {note}
    </Status>
  </Head>
)

/** What the link already says before the video is read. */
export function KnownBefore({ hasFile = true }: { hasFile?: boolean }) {
  return (
    <>
      <BackToResults />
      <PlaylistBeside />
      <CopiedNote />
      {hasFile && <SavedBefore />}
    </>
  )
}

/** The user did not paste this link, so they should know where it is from. */
export function CopiedNote() {
  if (!useIsCopiedLink()) return null
  return (
    <Text size="small" tone="muted">
      This is the link that you copied. You can switch this off in Settings.
    </Text>
  )
}

/** The video was opened inside a playlist. */
function PlaylistBeside() {
  const { link, changeLink } = useVideoStore()
  const list = listBeside(link)
  if (!list) return null
  return (
    <Offer action="Show the playlist" onPress={() => changeLink(list.url, true)}>
      This video is part of a playlist.
    </Offer>
  )
}
