import { useHistoryStore } from '@shared/ui/saved/history-store'
import { useHome } from '@shared/ui/app/home'
import { useEffect } from 'react'
import { AppState } from 'react-native'
import { MovingPage } from '../ui/moving-page'
import { DownloadingPage } from './downloading-page'
import { FirstPage } from './first-page'
import { moveParts } from './moving-parts'
import { SavedPage } from './saved-page'

/** What was saved, or what is being saved and waits. */
export function HomePage({ part }: { part: 'saved' | 'downloading' }) {
  const load = useHistoryStore((state) => state.load)
  const { isLoaded, isFirst, queue } = useHome()
  useEffect(moveParts, [])
  useEffect(() => {
    void load()
    // Files may have been moved while another app was in front.
    const change = AppState.addEventListener('change', (state) => {
      if (state === 'active') void load()
    })
    return () => change.remove()
  }, [load])
  return (
    <MovingPage>
      {isLoaded &&
        (part === 'downloading' ? (
          <DownloadingPage queue={queue} />
        ) : isFirst ? (
          <FirstPage />
        ) : (
          <SavedPage />
        ))}
    </MovingPage>
  )
}
