import { loadPicture } from '@shared/ui/history-store'
import { useEffect, useState } from 'react'
import { Image, View } from 'react-native'
import { useColours } from '../ui/colours'
import { Text } from '../ui/text'

const WIDTH = 96

/** The small picture that Grabmux keeps on this phone for a video in one of its lists. */
export function SavedPicture({ videoId }: { videoId: string }) {
  const colours = useColours()
  const [address, setAddress] = useState<string | null>(null)
  useEffect(() => {
    let isShown = true
    void loadPicture(videoId).then((address) => isShown && setAddress(address))
    return () => void (isShown = false)
  }, [videoId])
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        width: WIDTH,
        height: (WIDTH * 9) / 16,
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
        borderWidth: 1,
        borderRadius: 4,
        borderColor: colours.border,
        backgroundColor: colours.muted,
      }}
    >
      {address ? (
        <Image source={{ uri: address }} style={{ width: '100%', height: '100%' }} />
      ) : (
        <Text size="small" tone="muted" maxFontSizeMultiplier={1.1}>
          No picture
        </Text>
      )}
    </View>
  )
}
