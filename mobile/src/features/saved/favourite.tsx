import { FAVOURITE, turnFavourite, useIsFavourite } from '@shared/ui/saved/favourites'
import { useEffect, useState } from 'react'
import { Animated, View } from 'react-native'
import { ON_PICTURE, TAG } from '../../ui/colours'
import { Icon } from '../../ui/icon'
import { hasMotion, timing } from '../../ui/motion'
import { FILL } from '../../ui/picture'
import { Pressable } from '../../ui/pressable'

interface FavouriteButtonProps {
  /** The number of the saved video. */
  id: number
  onProblem: (problem: string) => void
  /** It stands on the page, and not on a picture. */
  isOnPage?: boolean
}

/** The heart is filled for a favourite, so that it does not depend on its colour alone. */
export function FavouriteButton({ id, onProblem, isOnPage }: FavouriteButtonProps) {
  const isFavourite = useIsFavourite(id)
  const [filled] = useState(() => new Animated.Value(isFavourite ? 1 : 0))
  useEffect(() => {
    const toValue = isFavourite ? 1 : 0
    if (hasMotion()) Animated.timing(filled, { toValue, ...timing('short') }).start()
    else filled.setValue(toValue)
  }, [filled, isFavourite])
  return (
    <Pressable
      accessibilityRole="togglebutton"
      accessibilityLabel={FAVOURITE}
      accessibilityState={{ checked: isFavourite }}
      onPress={() => void turnFavourite(id, onProblem)}
      ground={isOnPage ? 'page' : 'picture'}
      radius={24}
      style={{
        width: 48,
        height: 48,
        borderRadius: 24,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: isOnPage ? undefined : TAG,
      }}
    >
      <Icon name="heart" colour={isOnPage ? 'foreground' : ON_PICTURE} />
      <Animated.View
        style={[FILL, { alignItems: 'center', justifyContent: 'center', opacity: filled }]}
      >
        <Icon name="heartFull" colour={isOnPage ? 'mark' : 'primary'} />
      </Animated.View>
    </Pressable>
  )
}

/** On the picture of a favourite in a list. */
export const FavouriteMark = () => (
  <View
    style={{
      position: 'absolute',
      top: 6,
      right: 6,
      width: 24,
      height: 24,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: TAG,
    }}
  >
    <Icon name="heartFull" size={14} colour="primary" />
  </View>
)
