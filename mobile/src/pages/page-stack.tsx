import { useAppStore } from '@shared/ui/app/app-store'
import { useLayoutEffect, type ComponentType, type ReactNode } from 'react'
import { Keyboard, View } from 'react-native'
import { SwipeAway } from '../../modules/grabmux-engine/swipe-away'
import {
  depthOfPlace,
  isInBar,
  swipeBack,
  useSwipedTo,
  type BarPlace,
  type Place,
} from '../features/app/place-store'
import type { ShownText } from '../features/app/text-store'
import { RunningNow } from '../features/app/top-bar'
import { ListenLine } from '../features/listen/listening'
import { useColours } from '../ui/colours'
import { CURVES, hasMotion, PULL, TIMES } from '../ui/motion'
import { IsCovered, MovingPage, useWay, WayContext } from '../ui/moving-page'
import { AboutPage } from './about-page'
import { BarParts } from './bar-parts'
import { BottomBar } from './bottom-bar'
import { ListsPage, PlannedPage, UnfinishedPage } from './extra-pages'
import { FunctionsPage } from './functions-page'
import { SearchPage } from './search-page'
import { SettingsPage } from './settings-page'
import { SitesPage } from './sites-page'
import { TextPage } from './text-page'
import { WatchPage } from './watch-page'

const PAGES: Record<Exclude<Place, BarPlace>, ComponentType> = {
  search: SearchPage,
  planned: PlannedPage,
  unfinished: UnfinishedPage,
  lists: ListsPage,
  settings: SettingsPage,
  functions: FunctionsPage,
  sites: SitesPage,
  about: AboutPage,
  watch: WatchPage,
}

/** A log or a licence can be opened from every page. */
const TEXT_DEPTH = 3

interface PageStackProps {
  path: readonly Place[]
  /** Lies above all of them. */
  text: ShownText | null
}

/** The pages through which Back leads, each above the one before it. A swipe takes the upper one away. */
export function PageStack({ path, text }: PageStackProps) {
  const line = useAppStore((state) => state.settingsLine)
  // A video plays alone, so nothing waits below it.
  const places = text && path.includes('watch') ? [] : path
  // The parts of the bar are one page.
  const names: string[] = places.map((place) => (isInBar(place) ? 'parts' : place))
  if (text) names.push('text')
  const top = names.at(-1)!
  const way = useWay(top, text ? TEXT_DEPTH : depthOfPlace(path.at(-1)!))
  // Whoever swipes has seen the page come already.
  const swipedTo = useSwipedTo(top)
  return (
    <SwipeAway
      testID="pages"
      style={{ flex: 1 }}
      isOn={names.length > 1}
      glideMs={hasMotion() ? TIMES.short : 0}
      curve={CURVES.comes}
      {...PULL}
      onAway={() => swipeBack(names.at(-2)!)}
    >
      {names.map((name, index) => {
        const isTop = name === top
        const place = places[index]
        return (
          <WayContext
            // Settings that open at one line begin anew.
            key={name === 'settings' ? `settings ${line}` : name}
            value={isTop && swipedTo !== top ? way : undefined}
          >
            <Layer isTop={isTop}>
              {place ? (
                <PlacePage place={place} />
              ) : (
                text && (
                  <Page foot={<Foot />}>
                    <TextPage shown={text} />
                  </Page>
                )
              )}
            </Layer>
          </WayContext>
        )
      })}
    </SwipeAway>
  )
}

/** One page over the whole room. It stays as it is while another one lies above it. */
function Layer({ isTop, children }: { isTop: boolean; children: ReactNode }) {
  const colours = useColours()
  // Its field would keep the keyboard open.
  useLayoutEffect(() => {
    if (!isTop) Keyboard.dismiss()
  }, [isTop])
  return (
    <View
      collapsable={false}
      importantForAccessibility={isTop ? 'auto' : 'no-hide-descendants'}
      pointerEvents={isTop ? 'auto' : 'none'}
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: colours.background,
      }}
    >
      <IsCovered value={!isTop}>{children}</IsCovered>
    </View>
  )
}

const Page = ({ foot, children }: { foot?: ReactNode; children: ReactNode }) => (
  <>
    <MovingPage>{children}</MovingPage>
    {foot}
  </>
)

/** What goes on, on the pages that do not show it themselves. */
const Foot = () => (
  <>
    <RunningNow />
    <ListenLine />
  </>
)

function PlacePage({ place }: { place: Place }) {
  if (isInBar(place)) {
    return (
      <Page foot={<BottomBar place={place} />}>
        <BarParts place={place} />
      </Page>
    )
  }
  const Shown = PAGES[place]
  return (
    <Page foot={place !== 'search' && place !== 'watch' && <Foot />}>
      <Shown />
    </Page>
  )
}
