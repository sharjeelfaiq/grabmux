import { useWatchStore, type Shown } from '@shared/ui/watch/watch-store'
import { useEffect, useState } from 'react'
import { Image } from 'react-native'
import engine from '../../../modules/grabmux-engine'
import { savedFile } from '../../platform/saving'
import { hasOptions } from '../statuses/open-status'
import { FILL } from '../../ui/picture'
import { Pressable } from '../../ui/pressable'

interface SavedPhotoProps {
  one: Shown
  isShown: boolean
  onSeen: () => void
}

/** Shows one photo whole. It stays until the user swipes. */
export function SavedPhoto({ one, isShown, onSeen }: SavedPhotoProps) {
  const { change, fail } = useWatchStore()
  const [isBroken, setIsBroken] = useState(false)
  useEffect(() => {
    if (isShown && isBroken) void fail()
  }, [isShown, isBroken, fail])
  const hold = () => {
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
    </Pressable>
  )
}
