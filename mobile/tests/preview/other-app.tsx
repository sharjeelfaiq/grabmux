import type { Video } from '@shared/api'
import { useDownloadStore } from '@shared/ui/downloads/download-store'
import { currentChoice, useVideoStore } from '@shared/ui/video/video-store'
import { startingChoices } from '@shared/ui/video/choices'
import { useEffect, useState } from 'react'
import { Image, Text, View, type DimensionValue } from 'react-native'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { SharePanel } from '../../src/pages/share/share-panel'
import { useShareStore } from '../../src/pages/share/share-store'

/** Puts the panel into the state that the name of the scene wants. */
function show(video: Video, link: string, is: (what: string) => boolean): void {
  const videoId = video.id
  useShareStore.setState({ isOpen: true, video, videoId })
  const store = useVideoStore.setState
  if (is('reading')) return store({ link, state: { status: 'loading' } as never })
  if (is('list')) return store({ link, state: { status: 'list' } as never })
  if (is('failed')) {
    const failure = { kind: 'network', log: null }
    return store({ link, state: { status: 'failed', failure } as never })
  }
  store({
    link,
    parts: [videoId],
    ...startingChoices(null, { video }),
    ...(is('sound') && { quality: { kind: 'audio' } }),
    state: { status: 'ready', video } as never,
  })
  if (!is('saving') && !is('finished')) return
  const about = { jobId: 'job', video, choice: currentChoice() }
  store({ link: '', state: { status: 'empty' } })
  const progress = { step: 'video', percent: 38, secondsLeft: 20 }
  const running = { status: 'running', warnings: [], isStopping: false, progress }
  const finished = { status: 'finished', file: 'a.mp4', bytes: 2.9e8 }
  useDownloadStore.setState({
    download: { ...about, ...(is('saving') ? running : finished) } as never,
  })
}

interface OtherAppProps {
  video: Video
  link: string
  picture: string | null
  is: (what: string) => boolean
}

/** Stands for the app that somebody shares from. */
export function OtherApp({ video, link, picture, is }: OtherAppProps) {
  const [isOpen, setIsOpen] = useState(false)
  useEffect(() => {
    show(video, link, is)
    setIsOpen(true)
  }, [video, link, is])
  const grey = (width: DimensionValue, height = 14) => (
    <View style={{ width, height, borderRadius: 4, backgroundColor: '#d9dbd8' }} />
  )
  return (
    <SafeAreaProvider>
      <View style={{ flex: 1, backgroundColor: '#f6f6f6' }}>
        <Image source={{ uri: picture ?? '' }} style={{ width: '100%', aspectRatio: 16 / 9 }} />
        <View style={{ padding: 16, gap: 12 }}>
          <Text style={{ fontSize: 20 }}>Another app</Text>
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
