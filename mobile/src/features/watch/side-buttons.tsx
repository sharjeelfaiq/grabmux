import { COLLECTIONS, useCollectionStore } from '@shared/ui/saved/collection-store'
import type { SavedVideo } from '@shared/ui/saved/history-view'
import type { IconName } from '@shared/ui/common/icons'
import { isFromHistory, useWatchStore, type Shown } from '@shared/ui/watch/watch-store'
import { useWindowDimensions, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { hasOptions } from '../statuses/open-status'
import { ON_PICTURE, TAG, useColours } from '../../ui/colours'
import { IconButton } from '../../ui/icon'
import { FavouriteButton } from '../saved/favourite'
import { share } from '../saved/share'
import { useStatusSave } from './status-save'

/** In a lower window they would reach the buttons at the top. */
const LOW = 560
export const isLowFor = (height: number): boolean => height < LOW

/** What is often done with a video, on the lower right, where a thumb reaches it. */
export function SideButtons({ now }: { now: Shown }) {
  const insets = useSafeAreaInsets()
  const isLow = isLowFor(useWindowDimensions().height)
  const change = useWatchStore((state) => state.change)
  return (
    <View
      pointerEvents="box-none"
      style={{
        alignSelf: 'flex-end',
        flexDirection: isLow ? 'row' : 'column',
        gap: 12,
        // A swipe from the edge goes back.
        marginRight: insets.right + 12,
        marginBottom: 14,
      }}
    >
      {isFromHistory(now) ? <OfSaved item={now.item} file={now.file} /> : <OfStatus now={now} />}
      {hasOptions(now) && (
        <Round name="more" label="Options" onPress={() => change({ areOptionsOpen: true })} />
      )}
    </View>
  )
}

function OfSaved({ item, file }: { item: SavedVideo; file: string }) {
  const change = useWatchStore((state) => state.change)
  return (
    <>
      <FavouriteButton id={item.id} onProblem={(note) => change({ note })} />
      <Round
        name="share"
        label="Share"
        onPress={() => {
          change({ isPaused: true })
          void share(file).then((problem) => problem && change({ note: problem }))
        }}
      />
      <Round
        name="collections"
        label={COLLECTIONS}
        onPress={() => useCollectionStore.getState().showFor([item])}
      />
    </>
  )
}

/** Before it is saved, there is nothing to mark, to share or to sort. */
function OfStatus({ now }: { now: Shown }) {
  const colours = useColours()
  const { item, isSaving, isSavingThis, save } = useStatusSave(now)
  if (item) return <OfSaved item={item} file={item.file} />
  return (
    <IconButton
      name="downloading"
      label={isSavingThis ? 'Saving...' : 'Save'}
      colour="primary-foreground"
      disabled={isSaving}
      accessibilityState={{ disabled: isSaving }}
      onPress={() => void save()}
      style={{ borderRadius: 24, backgroundColor: colours.primary }}
    />
  )
}

interface RoundProps {
  name: IconName
  label: string
  onPress: () => void
}

/** Its ground lets it be read on bright and on dark pictures. */
const Round = (props: RoundProps) => (
  <IconButton {...props} colour={ON_PICTURE} style={{ borderRadius: 24, backgroundColor: TAG }} />
)
