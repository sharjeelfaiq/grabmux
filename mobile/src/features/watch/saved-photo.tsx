import { useWatchStore, type Shown } from '@shared/ui/watch/watch-store'
import { useEffect, useState } from 'react'
import { Image, Pressable } from 'react-native'
import { savedFile } from '../../platform/saving'
import { hasOptions } from '../statuses/open-status'
import { FILL } from '../video/picture'

/** Shows one photo whole. It stays until the user swipes. */
export function SavedPhoto({ one, isShown }: { one: Shown; isShown: boolean }) {
  const { change, fail } = useWatchStore()
  const [isBroken, setIsBroken] = useState(false)
  useEffect(() => {
    if (isShown && isBroken) void fail()
  }, [isShown, isBroken, fail])
  return (
    <Pressable
      accessibilityRole="image"
      accessibilityLabel={one.title}
      accessibilityElementsHidden={!isShown}
      importantForAccessibility={isShown ? 'yes' : 'no-hide-descendants'}
      focusable={isShown}
      onLongPress={() => change({ isBare: false, areOptionsOpen: hasOptions(one), note: null })}
      style={{ flex: 1 }}
    >
      <Image
        source={{ uri: savedFile(one.file).address }}
        resizeMode="contain"
        // Read in the size of the screen, because a photo can have many times as many pixels.
        resizeMethod="resize"
        onError={() => setIsBroken(true)}
        style={FILL}
      />
    </Pressable>
  )
}
