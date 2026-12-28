import { createElement, useEffect, useState } from 'react'
import { Image } from 'react-native'

// Stands in for expo-video and for the events of Expo. Nothing is played in the preview. A photo is the
// picture of a video, and "at-2412" in the scene is where it stands.
const photos = new URLSearchParams(location.search).get('photos')
const at = Number(/at-(\d+)/.exec(location.hash)?.[1] ?? 0)
const player = {
  currentTime: at,
  duration: at ? 7205 : 30,
  playing: false,
  status: 'idle',
  play() {},
  pause() {},
}
/** The same one each time, as on a phone. */
export const useVideoPlayer = (source: string) => useState(() => ({ ...player, source }))[0]
interface ViewProps {
  player: { source: string }
  contentFit: 'cover' | 'contain'
  style: object
}
export function VideoView({ player, contentFit, style }: ViewProps) {
  const id = /downloads\/(\d+)/.exec(player.source)?.[1]
  const uri = photos && id ? `${photos}/${id}.jpg` : player.source
  return createElement(Image, { source: { uri }, resizeMode: contentFit, style })
}
const WIDE = [{ isSupported: true, size: { width: 1600, height: 900 } }]
/** Only says once where the video stands, and how large it is. */
export function useEventListener(
  { duration }: { duration: number },
  name: string,
  listener: (news: {
    currentTime: number
    duration: number
    availableVideoTracks: typeof WIDE
  }) => void,
): void {
  useEffect(() => {
    const news = { currentTime: at, duration, availableVideoTracks: WIDE }
    if (name === 'sourceLoad' || (name === 'timeUpdate' && at)) listener(news)
  }, [name])
}
