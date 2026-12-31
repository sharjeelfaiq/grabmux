import { useWatchStore, type Shown } from '@shared/ui/watch/watch-store'
import { useEffect, useState } from 'react'
import { Image } from 'react-native'
import engine from '../../../modules/grabmux-engine'
import { savedFile } from '../../platform/saving'
import { hasOptions } from '../statuses/open-status'
import { FILL } from '../../ui/picture'
import { Pressable } from '../../ui/pressable'
import { MarkedHeart } from './marked-heart'
import { useFavouriteAction, useTaps } from './taps'

interface SavedPhotoProps {
  one: Shown
  isShown: boolean
  onSeen: () => void
}

/** Shows one photo whole. It stays until the user swipes. */
export function SavedPhoto({ one, isShown, onSeen }: SavedPhotoProps) {
  const { change, fail } = useWatchStore()
  const { tap, rest, marked } = useTaps(one, isShown)
  const [isBroken, setIsBroken] = useState(false)
  useEffect(() => {
    if (isShown && isBroken) void fail()
  }, [isShown, isBroken, fail])
  const hold = () => {
    rest()
    if (hasOptions(one)) engine.feel('hold')
    change({ isBare: false, areOptionsOpen: hasOptions(one), note: null })
  }
  return (
    <Pressable
      accessibilityRole="image"
      accessibilityLabel={one.title}
      accessibilityElementsHidden={!isShown}
      importantForAccessibility={isShown ? 'yes' : 'no-hide-descendants'}
      focusable={isShown}
      {...useFavouriteAction(one)}
      onPress={tap}
      onLongPress={hold}
      ground="picture"
      radius={0}
      isQuiet
      style={{ flex: 1 }}
    >
      <Image
        source={{ uri: savedFile(one.file).address }}
        resizeMode="contain"
        // Read in the size of the screen, because a photo can have many times as many pixels.
        resizeMethod="resize"
        onLoad={() => isShown && onSeen()}
        onError={() => setIsBroken(true)}
        style={FILL}
      />
      {isShown && marked && <MarkedHeart key={marked.count} {...marked} />}
    </Pressable>
  )
}
