import type { Video } from '@shared/api'
import { formatDuration } from '@shared/common/format-duration'
import { videoFacts } from '@shared/ui/video/video-facts'
import type { ReactNode } from 'react'
import { useWindowDimensions, View, type ViewStyle } from 'react-native'
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg'
import { ON_PICTURE } from '../../ui/colours'
import { CloseOnPicture } from '../../ui/icon'
import { FILL, Frame, LargeImage, Tag, useLargePicture } from '../../ui/picture'
import { Text } from '../../ui/text'

interface SharePictureProps {
  /** Not there while it is being read. */
  video: Video | null
  style: ViewStyle
  onClose: () => void
}

/** The picture of the video from edge to edge, with its title on it. */
export function SharePicture({ video, style, onClose }: SharePictureProps) {
  return video ? (
    <WithPicture {...{ video, style, onClose }} />
  ) : (
    <Ground hasPicture style={style} onClose={onClose}>
      <Title title="Reading the video" text="You can download it already." />
    </Ground>
  )
}

function WithPicture({ video, style, onClose }: SharePictureProps & { video: Video }) {
  const { id, title, thumbnailUrl, durationSeconds } = video
  const picture = useLargePicture(id, thumbnailUrl)
  return (
    <Ground
      hasPicture={picture.url !== null}
      style={style}
      onClose={onClose}
      picture={<LargeImage picture={picture} />}
    >
      <Title title={title} text={videoFacts(video)} />
      {durationSeconds !== null && (
        <Tag style={{ position: 'relative' }}>{formatDuration(durationSeconds)}</Tag>
      )}
    </Ground>
  )
}

interface GroundProps {
  hasPicture: boolean
  picture?: ReactNode
  style: ViewStyle
  onClose: () => void
  children: ReactNode
}

const Ground = ({ hasPicture, picture, style, onClose, children }: GroundProps) => (
  <Frame hasPicture={hasPicture} style={{ aspectRatio: undefined, borderRadius: 0, ...style }}>
    {picture}
    {/* Makes the words readable on every picture. */}
    <View pointerEvents="none" style={FILL}>
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id="shade" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0.2" stopColor="#0a0c0b" stopOpacity={picture ? 0 : 0.86} />
            <Stop offset="1" stopColor="#0a0c0b" stopOpacity={0.9} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#shade)" />
      </Svg>
    </View>
    <View
      style={{
        position: 'absolute',
        left: 20,
        right: 20,
        bottom: 14,
        flexDirection: 'row',
        alignItems: 'flex-end',
        gap: 12,
      }}
    >
      {children}
    </View>
    <CloseOnPicture onPress={onClose} />
  </Frame>
)

function Title({ title, text }: { title: string; text: string }) {
  const isNarrow = useWindowDimensions().width < 360
  return (
    <View style={{ flex: 1, gap: 2 }}>
      <Text
        isBold
        numberOfLines={2}
        maxFontSizeMultiplier={1.3}
        style={{
          color: ON_PICTURE,
          ...(isNarrow ? { fontSize: 18, lineHeight: 23 } : { fontSize: 21, lineHeight: 26 }),
        }}
      >
        {title}
      </Text>
      <Text size="small" numberOfLines={1} style={{ color: ON_PICTURE }}>
        {text}
      </Text>
    </View>
  )
}
