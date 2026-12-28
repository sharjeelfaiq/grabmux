import { MAIN_SITES } from '@shared/facts/sites/sites'
import { ScrollView, useWindowDimensions, View } from 'react-native'
import { useBarSpace } from '../features/app/bottom-bar'
import { Notices } from '../features/app/notices'
import { PartButtons } from '../features/app/top-bar'
import { LargeLines } from '../ui/logo'
import { Heading, Text } from '../ui/text'

/** Nothing was saved yet, so there is only one thing to do. */
export function FirstPage() {
  const barSpace = useBarSpace()
  const { height, width } = useWindowDimensions()
  const hasRoom = height > 560 && height > width
  return (
    <View style={{ flex: 1 }}>
      <ScrollView
        contentContainerStyle={{ flexGrow: 1, justifyContent: 'flex-end', alignItems: 'center' }}
      >
        {hasRoom && (
          <View
            style={{
              flex: 1,
              width: '100%',
              maxWidth: 600,
              minHeight: 170,
              overflow: 'hidden',
              left: 20,
            }}
          >
            <LargeLines width={Math.min(width, 640) * 0.62} />
          </View>
        )}
        <View
          style={{
            width: '100%',
            maxWidth: 640,
            padding: 20,
            paddingTop: hasRoom ? 28 : 64,
            paddingBottom: barSpace,
            gap: 12,
          }}
        >
          <Heading
            style={{ fontSize: 34, lineHeight: 40, letterSpacing: -0.5, maxWidth: 300 }}
            maxFontSizeMultiplier={1.5}
          >
            Save a video to this phone
          </Heading>
          <Text tone="muted" style={{ marginBottom: 8 }}>
            Copy a link and press Paste. Or press Share in {MAIN_SITES}, and choose Grabmux.
          </Text>
          <Notices />
        </View>
      </ScrollView>
      <View style={{ position: 'absolute', top: 8, right: 8, flexDirection: 'row' }}>
        <PartButtons />
      </View>
    </View>
  )
}
