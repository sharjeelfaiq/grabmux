import type { Video } from '@shared/api'
import { formatDuration } from '@shared/common/format-duration'
import { videoFacts } from '@shared/ui/video/video-facts'
import { View, type ViewStyle } from 'react-native'
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg'
import { COLOURS, ON_PICTURE } from '../../ui/colours'
import { CloseOnPicture } from '../../ui/icon'
import { FILL, Frame, LargeImage, Tag, useLargePicture } from '../../ui/picture'
import { WaitingInside } from '../../ui/progress/waiting'
import { Heading, Text } from '../../ui/text'

interface SharePictureProps {
  /** Not there while it is being read. */
  video: Video | null
  /** What the link itself says. Null when it does not name one video. */
  videoId: string | null
  /** In place of the title and the facts. */
  words?: { title: string; note: string } | undefined
  style: ViewStyle
  onClose: () => void
}

/** The picture of the video with its title on it. */
export function SharePicture({ video, videoId, words, style, onClose }: SharePictureProps) {
  const picture = useLargePicture(video?.id ?? videoId, video?.thumbnailUrl ?? null)
  const length = video?.durationSeconds
  const isWaiting = !video && !words
  const { title, note } =
    words ??
    (video
      ? { title: video.title, note: videoFacts(video) }
      : { title: 'Reading the video', note: 'You can download it already.' })
  return (
    <Frame hasPicture style={{ aspectRatio: undefined, backgroundColor: COLOURS.row[1], ...style }}>
      <LargeImage picture={picture} />
      <Shade />
      {isWaiting && <WaitingInside />}
      <View
        style={{
          ...{ position: 'absolute', left: 20, right: 20, bottom: 14 },
          ...{ flexDirection: 'row', alignItems: 'flex-end', gap: 12 },
        }}
      >
        <View style={{ flex: 1 }}>
          <Heading numberOfLines={2} style={{ color: ON_PICTURE }}>
            {title}
          </Heading>
          <Text size="small" numberOfLines={1} style={{ color: ON_PICTURE }}>
            {note}
          </Text>
        </View>
        {length != null && <Tag style={{ position: 'relative' }}>{formatDuration(length)}</Tag>}
      </View>
      <CloseOnPicture onPress={onClose} />
    </Frame>
  )
}

/** Makes white words readable on every picture. */
const Shade = () => (
  <View pointerEvents="none" style={FILL}>
    <Svg width="100%" height="100%">
      <Defs>
        <LinearGradient id="shade" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0.2" stopColor="#0a0c0b" stopOpacity={0} />
          <Stop offset="1" stopColor="#0a0c0b" stopOpacity={0.9} />
        </LinearGradient>
      </Defs>
      <Rect width="100%" height="100%" fill="url(#shade)" />
    </Svg>
  </View>
)
