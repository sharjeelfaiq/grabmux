import { WHAT_IT_CAN_DO, type Place } from '@shared/ui/guide/function-list'
import { useGuideStore } from '@shared/ui/guide/guide-store'
import { useAppStore } from '@shared/ui/app/app-store'
import { FunctionList } from '@/features/guide/function-list'
import { openList } from '@/features/lists/other-lists'
import { TextPage } from './text-page'

function goTo(place: Place): void {
  const { openSetting, openPart, openPage } = useAppStore.getState()
  switch (place.to) {
    case 'setting':
      return openSetting(place.group, place.line)
    case 'part':
      return openPart(place.part)
    case 'following':
      openList('kept')
      return openPart('downloading')
    case 'sites':
    case 'apps':
      return openPage(place.to)
    case 'statuses':
    case 'search':
      // Windows has no statuses, and its search is always on top.
      return
  }
}

export function FunctionsPage() {
  const isFromVideos = useGuideStore((state) => state.isFromVideos)
  return (
    <TextPage title={WHAT_IT_CAN_DO} above={isFromVideos ? 'home' : 'settings'}>
      <FunctionList goTo={goTo} />
    </TextPage>
  )
}
