import { useWatchStore } from '@shared/ui/watch/watch-store'
import {
  createContext,
  use,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type RefObject,
} from 'react'
import { Animated, Image, View } from 'react-native'
import { boxOf, placeOn, setAway, type Box, type ShownView } from '../features/saved/picture-places'
import { hasMotion, timing } from '../ui/motion'
import { FILL } from '../ui/picture'

/** 0 is the list, and 1 the page Watch. In the middle of opening, the way back begins where it is. */
const progress = new Animated.Value(1)
const black = { backgroundColor: '#000000', opacity: progress }

interface Turn {
  top: string
  /** The page changes by a video that opens or closes. Then nothing comes from the side. */
  isByVideo: boolean
  moves: 'opens' | 'closes' | null
}

/** Whether a video has just been opened from a page, or closed. */
export function useVideoTurn(top: string) {
  const [turn, setTurn] = useState<Turn>({ top, isByVideo: false, moves: null })
  if (turn.top !== top) {
    const isWatch = top === 'watch'
    // A log above a video is not a list with its picture.
    const isByVideo = (isWatch || turn.top === 'watch') && top !== 'text' && turn.top !== 'text'
    const moves = isByVideo && hasMotion() ? (isWatch ? 'opens' : 'closes') : null
    setTurn({ top, isByVideo, moves })
  }
  const end = () => setTurn((now) => (now.top === top ? { ...now, moves: null } : now))
  return { ...turn, end }
}

interface Opening {
  /** The page from which it is opened. */
  from: string
  end: () => void
}
/** While the page Watch is being opened, and null otherwise. */
export const OpeningContext = createContext<Opening | null>(null)

interface Picture {
  address: string
  /** The size and place that it has as a whole. */
  whole: Box
  /** The one that it has in the list, seen from there. */
  inList: { scale: number; x: number; y: number }
}

/** The picture in the list, and how it lies as a whole in this room. Null when it is not in view. */
function pictureIn(room: Box | null, page: string, id: number | null): Picture | null {
  const place = id === null ? undefined : placeOn(page, id)
  const box = boxOf(place?.view.current)
  if (!room || !box || !place?.address || !(box.width > 0 && box.height > 0)) return null
  const [x, y] = [box.x - room.x, box.y - room.y]
  const isInView = x + box.width > 0 && x < room.width && y + box.height > 0 && y < room.height
  if (!isInView) return null
  const grown = Math.min(room.width / box.width, room.height / box.height)
  const [width, height] = [box.width * grown, box.height * grown]
  return {
    address: place.address,
    whole: { x: (room.width - width) / 2, y: (room.height - height) / 2, width, height },
    inList: {
      scale: 1 / grown,
      x: x + box.width / 2 - room.width / 2,
      y: y + box.height / 2 - room.height / 2,
    },
  }
}

function MovedPicture({ picture, opacity }: { picture: Picture; opacity?: Animated.Value }) {
  const { address, whole, inList } = picture
  const from = (start: number, end: number) =>
    progress.interpolate({ inputRange: [0, 1], outputRange: [start, end] })
  return (
    <Animated.View
      testID="growing"
      style={{
        position: 'absolute',
        left: whole.x,
        top: whole.y,
        width: whole.width,
        height: whole.height,
        opacity,
        transform: [
          { translateX: from(inList.x, 0) },
          { translateY: from(inList.y, 0) },
          { scale: from(inList.scale, 1) },
        ],
      }}
    >
      <Image
        source={{ uri: address }}
        resizeMode="cover"
        fadeDuration={0}
        style={{ width: '100%', height: '100%' }}
      />
    </Animated.View>
  )
}

/**
 * For the page Watch. The page below it becomes black, and the picture grows. Only then the video is shown behind it,
 * because Android draws a video on a surface of its own, which cannot fade.
 */
export function useOpening(now: string | undefined, room: RefObject<ShownView | null>) {
  const opening = use(OpeningContext)
  const [picture, setPicture] = useState<Picture | null>(null)
  const [isSeen, setIsSeen] = useState(false)
  const [first] = useState(now)
  const [fade] = useState(() => new Animated.Value(1))
  const isOpening = opening !== null
  const start = useRef(opening)
  useLayoutEffect(() => {
    if (!start.current) return progress.setValue(1)
    const { from, end } = start.current
    const { last } = useWatchStore.getState()
    const picture = pictureIn(boxOf(room.current), from, last)
    setPicture(picture)
    if (picture) setAway(last)
    progress.setValue(0)
    const grows = Animated.timing(progress, { toValue: 1, ...timing('long', 'moves') })
    grows.start(({ finished }) => finished && end())
    return () => setAway(null)
  }, [room])
  useEffect(() => {
    if (isOpening || !isSeen || !picture) return
    const goes = Animated.timing(fade, { toValue: 0, ...timing('short') })
    goes.start(({ finished }) => finished && setPicture(null))
    return () => goes.stop()
  }, [isOpening, isSeen, picture, fade])
  const isShown = picture && now === first
  return {
    isOpening,
    /** What is on the page besides the video. */
    comes: isOpening ? { opacity: progress } : undefined,
    ground: isOpening ? black : { backgroundColor: '#000000' },
    picture: isShown && <MovedPicture picture={picture} opacity={fade} />,
    /** The first picture of the video or the photo is there. */
    onSeen: () => setIsSeen(true),
    /** The phone was turned, so the place is not right any more. */
    forget: () => setPicture(null),
  }
}

/** Above the list that is there again. The black goes, and the picture returns to its place. */
export function ClosingPicture({ page, onEnd }: { page: string; onEnd: () => void }) {
  const room = useRef<ShownView>(null)
  const [picture, setPicture] = useState<Picture | null>(null)
  const end = useRef(onEnd)
  useLayoutEffect(() => {
    const { last } = useWatchStore.getState()
    const picture = pictureIn(boxOf(room.current), page, last)
    setPicture(picture)
    if (picture) setAway(last)
    const shrinks = Animated.timing(progress, { toValue: 0, ...timing('long', 'moves') })
    shrinks.start(({ finished }) => finished && end.current())
    return () => {
      shrinks.stop()
      setAway(null)
    }
  }, [page])
  return (
    <View
      ref={room}
      collapsable={false}
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
      style={FILL}
    >
      <Animated.View style={[FILL, black]} />
      {picture && <MovedPicture picture={picture} />}
    </View>
  )
}

/** Keeps the value where Android moves it, also between the two pages. */
export const KeptProgress = () => (
  <Animated.View
    pointerEvents="none"
    style={{ position: 'absolute', width: 0, height: 0, opacity: progress }}
  />
)
