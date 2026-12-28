import { useEffect, useRef, type ComponentRef } from 'react'
import { ScrollView, View } from 'react-native'
import { useBarSpace } from './bottom-bar'
import { Notices } from '../features/app/notices'
import { GuideLine } from '../features/guide/hint-line'
import { Saved } from '../features/saved/saved'
import { PartTitle } from '../features/app/top-bar'

/** How far down the user was before they opened another part. */
let lastPlace = 0

/** Everything that was saved, with its pictures. */
export function SavedPage() {
  const barSpace = useBarSpace()
  const page = useRef<ComponentRef<typeof ScrollView>>(null)
  useEffect(() => page.current?.scrollTo({ y: lastPlace, animated: false }), [])
  return (
    <ScrollView
      ref={page}
      contentContainerStyle={{ paddingBottom: barSpace }}
      scrollEventThrottle={100}
      // It would also take the first touch in the question for a name, which lies above it.
      keyboardShouldPersistTaps="handled"
      onScroll={({ nativeEvent }) => void (lastPlace = nativeEvent.contentOffset.y)}
    >
      <PartTitle title="Saved" />
      <View style={{ width: '100%', maxWidth: 640, paddingHorizontal: 20, gap: 12 }}>
        <Notices />
        <GuideLine />
      </View>
      <Saved />
    </ScrollView>
  )
}
