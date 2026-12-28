import { MAIN_SITES } from '@shared/facts/sites/sites'
import { ScrollView, useWindowDimensions, View } from 'react-native'
import { useBarSpace } from './bar/bottom-bar'
import { Notices } from '../features/app/notices'
import { PartButtons } from '../features/app/top-bar'
import { LargeLines } from '../features/app/logo'
import { Heading, Text } from '../ui/text'

/** Nothing was saved yet, so there is only one thing to do. */
export function FirstPage() {
  const barSpace = useBarSpace()
  const { height, width, fontScale } = useWindowDimensions()
  const isWide = width > 560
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
              minHeight: 90,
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
            // The buttons at the right of a wide screen leave the words their line.
            paddingTop: hasRoom ? 28 : isWide ? 16 : 64,
            paddingBottom: barSpace,
            gap: 12,
          }}
        >
          <Heading
            size="start"
            // Beside the buttons at the right of a wide screen.
            style={{
              maxWidth: !isWide ? 300 * Math.max(fontScale, 1) : hasRoom ? undefined : width - 248,
            }}
          >
            Save a video to this phone
          </Heading>
          <Text tone="muted" style={{ marginBottom: 8 }}>
            Copy a link and press Paste. Or press Share in {MAIN_SITES}, and choose Grabmux.
          </Text>
          <Notices />
        </View>
        {/* They go with the page, or its words would pass below them. */}
        <View style={{ position: 'absolute', top: 8, right: 8, flexDirection: 'row' }}>
          <PartButtons />
        </View>
      </ScrollView>
    </View>
  )
}
