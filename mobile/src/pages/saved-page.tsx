import { ScrollView, View } from 'react-native'
import { useBarSpace } from './bottom-bar'
import { Notices } from '../features/app/notices'
import { GuideLine } from '../features/guide/hint-line'
import { useChoiceRoom } from '../features/saved/choosing'
import { DragPage } from '../features/saved/drag-choice'
import { Saved } from '../features/saved/saved'
import { PartTitle } from '../features/app/top-bar'
import { useScrollPlace } from './scroll-place'

/** How far down the user was before they opened another part. */
const savedPlace = { y: 0 }

/** Everything that was saved, with its pictures. */
export function SavedPage() {
  const barSpace = useBarSpace() + useChoiceRoom()
  const scroll = useScrollPlace(savedPlace, barSpace)
  return (
    <DragPage scroll={scroll.ref} place={savedPlace} below={barSpace}>
      {(held) => (
        <ScrollView
          {...scroll}
          {...held}
          contentContainerStyle={{ paddingBottom: barSpace }}
          // It would also take the first touch in the question for a name, which lies above it.
          keyboardShouldPersistTaps="handled"
        >
          <PartTitle title="Saved" />
          <View style={{ width: '100%', maxWidth: 640, paddingHorizontal: 20, gap: 12 }}>
            <Notices />
            <GuideLine />
          </View>
          <Saved />
        </ScrollView>
      )}
    </DragPage>
  )
}
