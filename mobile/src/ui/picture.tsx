import { showPicture } from '@shared/ui/common/picture'
import { largePicture } from '@shared/ui/common/picture'
import { useEffect, useLayoutEffect, useState, type ComponentProps, type ReactNode } from 'react'
import { View, type ViewStyle } from 'react-native'
import { RADIUS, TAG, useRaised } from './colours'
import { SoftPicture } from './soft-picture'
import { Text } from './text'

/** What YouTube sends in place of a picture that it does not have is this wide. */
const NONE_WIDTH = 120
/** Beside words, a picture has the same size and corners in every list. */
export const ROW_PICTURE = {
  width: 112,
  aspectRatio: 16 / 9,
  borderRadius: RADIUS.medium,
  overflow: 'hidden',
} as const
export const FILL = { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 } as const

/** The large picture of a video, or the small one where there is no other. */
export function useLargePicture(videoId: string | null, small: string | null) {
  const [broken, setBroken] = useState<string[]>([])
  const [isHigh, setIsHigh] = useState(false)
  const large = videoId === null ? null : largePicture(videoId)
  const url = [large, small].find((one) => one && !broken.includes(one)) ?? null
  return {
    url,
    /** A high one is not cut off. */
    isHigh,
    setIsHigh,
    skip: () => url && setBroken((before) => [...before, url]),
  }
}
type LargePicture = ReturnType<typeof useLargePicture>

export function LargeImage({ picture }: { picture: LargePicture }) {
  const { url, isHigh, setIsHigh, skip } = picture
  if (!url) return null
  return (
    <SoftPicture
      source={{ uri: url }}
      resizeMode={isHigh ? 'contain' : 'cover'}
      onError={skip}
      onLoad={({ nativeEvent: { source } }) => {
        // Only a phone says how large it is.
        if (!source) return
        if (source.width <= NONE_WIDTH && url.startsWith('https:')) skip()
        setIsHigh(source.height > source.width)
      }}
    />
  )
}

interface FrameProps {
  hasPicture: boolean
  /** Too small for words. */
  isSmall?: boolean
  ref?: ComponentProps<typeof View>['ref']
  style?: ViewStyle | undefined
  children: ReactNode
}

export function Frame({ hasPicture, isSmall, ref, style, children }: FrameProps) {
  const raised = useRaised()
  return (
    <View
      ref={ref}
      style={[
        {
          width: '100%',
          aspectRatio: 16 / 9,
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden',
          borderRadius: RADIUS.large,
          backgroundColor: raised,
        },
        style,
      ]}
    >
      {!hasPicture && !isSmall && (
        <Text size="small" tone="muted" maxFontSizeMultiplier={1.1}>
          No picture
        </Text>
      )}
      {children}
    </View>
  )
}

interface TagProps {
  isLarge?: boolean
  style: ViewStyle
  children: ReactNode
}

/** Words on a picture. */
export const Tag = ({ isLarge, style, children }: TagProps) => (
  <View
    style={[
      {
        position: 'absolute',
        paddingHorizontal: isLarge ? 12 : 7,
        paddingVertical: isLarge ? 4 : 2,
        borderRadius: isLarge ? RADIUS.medium : RADIUS.small,
        backgroundColor: TAG,
      },
      style,
    ]}
  >
    <Text
      isBold
      size={isLarge ? 'page' : 'label'}
      maxFontSizeMultiplier={1.3}
      style={{ color: '#ffffff', fontVariant: ['tabular-nums'] }}
    >
      {children}
    </Text>
  </View>
)

/** The small picture that Grabmux keeps on this phone for a video in one of its lists. */
export function useSavedPicture(videoId: string | null): string | null {
  const [address, setAddress] = useState<string | null>(null)
  useEffect(() => showPicture(videoId, setAddress), [videoId])
  return address
}

interface SavedPictureProps {
  videoId: string
  /** For a file that is not there. */
  isPale?: boolean
  isSmall?: boolean
  /** For whoever has to know where it is and what it shows. */
  place?: { view: FrameProps['ref']; hear: (address: string | null) => void }
  style?: ViewStyle
  children?: ReactNode
}

export function SavedPicture(props: SavedPictureProps) {
  const { videoId, isPale, isSmall, place, style, children } = props
  const address = useSavedPicture(videoId)
  useLayoutEffect(() => place?.hear(address), [place, address])
  return (
    <Frame hasPicture={address !== null} isSmall={isSmall} ref={place?.view} style={style}>
      {address && (
        <SoftPicture
          source={{ uri: address }}
          resizeMode="cover"
          style={{ opacity: isPale ? 0.4 : 1 }}
        />
      )}
      {children}
    </Frame>
  )
}
