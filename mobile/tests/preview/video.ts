// Stands in for expo-video and for the events of Expo. Nothing is played in the preview.
const player = {
  currentTime: 0,
  duration: 0,
  playing: false,
  status: 'idle',
  play() {},
  pause() {},
}
export const useVideoPlayer = () => player
export const VideoView = () => null
export const useEventListener = () => undefined
