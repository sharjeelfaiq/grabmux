import { View } from 'react-native'
import { useBarSpace } from './bar/bottom-bar'
import { Notices } from '../features/app/notices'
import { GuideLine } from '../features/guide/hint-line'
import { Saved } from '../features/saved/saved'
import { paste } from '../features/app/place-store'
import { PartPage } from './part-page'
import { useScrollPlace } from './scroll-place'

/** How far down the user was before they opened another part. */
const savedPlace = { y: 0 }

/** Everything that was saved, with its pictures. */
export function SavedPage() {
  const barSpace = useBarSpace()
  const scroll = useScrollPlace(savedPlace, barSpace)
  return (
    <PartPage
      {...{ name: 'saved', title: 'Saved', scroll, place: savedPlace }}
      // It would also take the first touch in the question for a name, which lies above it.
      keyboardShouldPersistTaps="handled"
    >
      <View style={{ width: '100%', maxWidth: 640, paddingHorizontal: 20, gap: 12 }}>
        <Notices />
        <GuideLine />
        {/* For the same distance below the last piece of news, if there is one. */}
        <View />
      </View>
      <Saved onPaste={() => void paste()} />
    </PartPage>
  )
}
