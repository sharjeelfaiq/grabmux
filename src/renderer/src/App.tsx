import { useEffect } from 'react'
import { PageMenu } from '@/components/page-menu'
import { AboutPage } from '@/pages/about-page'
import { DownloadPage } from '@/pages/download-page'
import { SettingsPage } from '@/pages/settings-page'
import { useAppStore } from '@/store/app-store'
import { useAppUpdateStore } from '@/store/app-update-store'

const PAGES = { download: DownloadPage, settings: SettingsPage, about: AboutPage }

export function App() {
  const page = useAppStore((state) => state.page)
  const loadSettings = useAppStore((state) => state.loadSettings)
  useEffect(() => {
    void loadSettings()
    // The folder may have been moved or restored while another app was in front.
    const reload = () => void loadSettings()
    window.addEventListener('focus', reload)
    return () => window.removeEventListener('focus', reload)
  }, [loadSettings])

  // A failed check is only mentioned in Settings.
  useEffect(() => void useAppUpdateStore.getState().check(), [])

  const CurrentPage = PAGES[page]
  return (
    <div className="flex h-full flex-col">
      <PageMenu />
      <CurrentPage />
    </div>
  )
}
