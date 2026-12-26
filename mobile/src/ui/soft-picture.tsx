import { Image, type ImageProps } from 'react-native'
import { TIMES, useMotionStore } from './motion'

/** Fills its frame, and fades in when it is loaded. Android shows one that it still has at once. */
export function SoftPicture({ style, ...others }: ImageProps) {
  const hasMotion = useMotionStore((state) => state.hasMotion)
  return (
    <Image
      fadeDuration={hasMotion ? TIMES.short : 0}
      style={[{ width: '100%', height: '100%' }, style]}
      {...others}
    />
  )
}
