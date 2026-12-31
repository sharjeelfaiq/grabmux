import { useAppStore } from '@shared/ui/app/app-store'
import { WHAT_IT_CAN_DO, type Place } from '@shared/ui/guide/function-list'
import { useRef, type ComponentRef } from 'react'
import { type ScrollView } from 'react-native'
import { PageLayout } from '../features/app/page-layout'
import {
  openExtra,
  openSearch,
  showHome,
  showPart,
  showStatuses,
} from '../features/app/place-store'
import { FunctionList } from '../features/guide/function-list'

function goTo(place: Place): void {
  const { openSetting, openPage } = useAppStore.getState()
  switch (place.to) {
    case 'setting':
      return openSetting(place.group, place.line)
    case 'part':
      return showPart(place.part)
    case 'following':
      showPart('downloading')
      return openExtra('lists')
    case 'statuses':
      return showStatuses()
    case 'search':
      showHome()
      openPage('home')
      return openSearch()
    case 'sites':
    case 'apps':
      return openPage(place.to)
  }
}

export function FunctionsPage() {
  const page = useRef<ComponentRef<typeof ScrollView>>(null)
  return (
    <PageLayout title={WHAT_IT_CAN_DO} scroll={page}>
      <FunctionList
        goTo={goTo}
        onFound={(line) =>
          // Only after the first layout is there a place to measure.
          requestAnimationFrame(() => {
            const list = page.current
            if (!list) return
            line.measureLayout(list.getInnerViewRef() as never, (_x, y) =>
              list.scrollTo({ y: Math.max(y - 80, 0), animated: false }),
            )
          })
        }
      />
    </PageLayout>
  )
}
