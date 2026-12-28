import type { Video } from '@shared/api'
import { useAppStore } from '@shared/ui/app/app-store'
import { useDownloadStore } from '@shared/ui/downloads/download-store'
import { currentChoice, useVideoStore } from '@shared/ui/video/video-store'
import { useEffect, useState } from 'react'
import { flushSync } from 'react-dom'
import { Image, Pressable, Text, View, type DimensionValue } from 'react-native'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { SharePanel } from '../../src/features/share/share-panel'

/** A browser has no motion of its own between two layouts, as Android has. */
const glide = (change: () => void) => {
  const start = document.startViewTransition?.bind(document)
  if (start) start(() => flushSync(change))
  else change()
}

/** So long the made-up download takes. */
const SECONDS = 6

/** Nothing is downloaded here. The panel gets the same reports as from a real download. */
function playDownload(video: Video) {
  let timer: ReturnType<typeof setInterval>
  const about = { jobId: 'job', video }
  const start = async () => {
    const choice = currentChoice()
    let percent = 0
    const report = () => ({
      download: {
        ...{ ...about, status: 'running', choice, warnings: [], isStopping: false },
        progress: { step: 'video', percent },
      } as never,
    })
    glide(() => useDownloadStore.setState(report()))
    timer = setInterval(() => {
      percent += 100 / (SECONDS * 4)
      if (percent < 100) return useDownloadStore.setState(report())
      clearInterval(timer)
      glide(() =>
        useDownloadStore.setState({
          download: { ...about, status: 'finished', choice, file: 'a.mp4', bytes: 2.9e8 } as never,
        }),
      )
    }, 250)
  }
  const cancel = async () => {
    clearInterval(timer)
    glide(() => useDownloadStore.setState({ download: { status: 'idle' } }))
  }
  useDownloadStore.setState({ start: start as never, cancel })
}

/** Stands for the app that somebody shares from. */
export function OtherApp({ video, picture }: { video: Video; picture: string | null }) {
  const [isOpen, setIsOpen] = useState(true)
  useEffect(() => {
    void useAppStore.getState().loadSettings()
    playDownload(video)
    if (location.hash.includes('saving'))
      void (useDownloadStore.getState().start as () => Promise<void>)()
  }, [video])
  const shareAgain = () => {
    const { link } = useVideoStore.getState()
    useDownloadStore.setState({ download: { status: 'idle' } })
    useVideoStore.setState({
      link: link || 'https://youtu.be/dQw4w9WgXcQ',
      state: { status: 'loading' } as never,
    })
    setIsOpen(true)
    setTimeout(
      () =>
        useVideoStore.setState({ parts: [video.id], state: { status: 'ready', video } as never }),
      1400,
    )
  }
  const grey = (width: DimensionValue, height = 14) => (
    <View style={{ width, height, borderRadius: 4, backgroundColor: '#d9dbd8' }} />
  )
  return (
    <SafeAreaProvider>
      <View style={{ flex: 1, backgroundColor: '#f6f6f6' }}>
        <Image source={{ uri: picture ?? '' }} style={{ width: '100%', aspectRatio: 16 / 9 }} />
        <View style={{ padding: 16, gap: 12 }}>
          <Text style={{ fontSize: 20 }}>Another app</Text>
          <Pressable
            accessibilityRole="button"
            onPress={shareAgain}
            style={{ alignSelf: 'flex-start', padding: 12, borderWidth: 1, borderColor: '#767c78' }}
          >
            <Text style={{ fontSize: 16 }}>Share to Grabmux</Text>
          </Pressable>
          {grey('90%')}
          {grey('60%')}
          {grey('100%', 120)}
          {grey('80%')}
        </View>
      </View>
      {isOpen && <SharePanel onClose={() => setIsOpen(false)} />}
    </SafeAreaProvider>
  )
}
