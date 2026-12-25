import type { Video } from '@shared/api'
import { videoFacts } from '@shared/ui/video-facts'
import { useState, type ReactNode } from 'react'
import { Image, View } from 'react-native'
import { useColours } from '../ui/colours'
import { Text } from '../ui/text'

interface VideoSummaryProps {
  video: Video
  /** Small leaves room for the choices below it. Large has the picture above the text. */
  size: 'small' | 'large'
  /** Shown after the length. */
  extra?: string
  /** One more line. */
  children?: ReactNode
}

export function VideoSummary({ video, size, extra, children }: VideoSummaryProps) {
  const { title, thumbnailUrl } = video
  const isSmall = size === 'small'
  return (
    <View style={isSmall ? { flexDirection: 'row', alignItems: 'center', gap: 12 } : { gap: 12 }}>
      <Thumbnail key={thumbnailUrl} url={thumbnailUrl} width={isSmall ? 128 : undefined} />
      <View style={{ flexShrink: 1, gap: 4 }}>
        <Text
          isBold
          size={isSmall ? 'normal' : 'large'}
          numberOfLines={3}
          accessibilityRole="header"
        >
          {title}
        </Text>
        <Text tone="muted">{videoFacts(video, extra)}</Text>
        {children}
      </View>
    </View>
  )
}

function Thumbnail({ url, width }: { url: string | null; width?: number }) {
  const colours = useColours()
  const [isBroken, setIsBroken] = useState(false)
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        width: width ?? '100%',
        maxWidth: 480,
        aspectRatio: 16 / 9,
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
        borderWidth: 1,
        borderRadius: 4,
        borderColor: colours.border,
        backgroundColor: colours.muted,
      }}
    >
      {url && !isBroken ? (
        <Image
          source={{ uri: url }}
          resizeMode="contain"
          onError={() => setIsBroken(true)}
          style={{ width: '100%', height: '100%' }}
        />
      ) : (
        <Text size="small" tone="muted">
          No picture
        </Text>
      )}
    </View>
  )
}
