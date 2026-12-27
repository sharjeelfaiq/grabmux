import { createElement, useState } from 'react'
import { Image } from 'react-native'

// Stands in for expo-video and for the events of Expo. Nothing is played in the preview, and a photo is
// the picture of a video.
const player = {
  currentTime: 0,
  duration: 30,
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
export const VideoView = ({ player, contentFit, style }: ViewProps) =>
  createElement(Image, { source: { uri: player.source }, resizeMode: contentFit, style })
export const useEventListener = () => undefined
