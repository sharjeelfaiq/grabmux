import { useAppStore } from '@shared/ui/app/app-store'
import { useListening } from '@shared/ui/listen/listen-view'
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
import { ListenLine } from '../features/listen/listen-line'
import { Beneath } from '../ui/colours'
import { Fade } from '../ui/fade'
import { pulling } from '../ui/motion'
import { IsCovered, MovingPage, PageName, useWay, WayContext } from '../ui/moving-page'
import { useWindowShape } from '../ui/room'
import { AboutPage } from './about-page'
import { AppsPage } from './apps-page'
import { BarParts } from './bar/bar-parts'
import { BottomBar, Rail } from './bar/bottom-bar'
import { ListsPage, PlannedPage, UnfinishedPage } from './extra-pages'
import { ClosingPicture, KeptProgress, OpeningContext, useVideoTurn } from './growing-picture'
import { FunctionsPage } from './functions-page'
import { isToned, usePageGround } from './page-ground'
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
  apps: AppsPage,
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
  // A log or a licence above a video is alone.
  const places = text && path.includes('watch') ? [] : path
  // The parts of the bar are one page.
  const names: string[] = places.map((place) => (isInBar(place) ? 'parts' : place))
  if (text) names.push('text')
  const top = names.at(-1)!
  const way = useWay(top, text ? TEXT_DEPTH : depthOfPlace(path.at(-1)!))
  // Whoever swipes has seen the page come already.
  const swipedTo = useSwipedTo(top)
  const turn = useVideoTurn(top)
  const isWatch = top === 'watch'
  const opening = turn.moves === 'opens' ? { from: names.at(-2) ?? '', end: turn.end } : null
  return (
    <>
      <SwipeAway
        testID="pages"
        style={{ flex: 1 }}
        // A video has swipes of its own.
        isOn={names.length > 1 && !isWatch}
        isClear={opening !== null}
        {...pulling()}
        onAway={() => swipeBack(names.at(-2)!)}
      >
        {names.map((name, index) => {
          const isTop = name === top
          const place = places[index]
          return (
            <WayContext
              // Settings that open at one line begin anew.
              key={name === 'settings' ? `settings ${line}` : name}
              value={isTop && swipedTo !== top && !turn.isByVideo ? way : undefined}
            >
              <Layer name={name} isTop={isTop} isClear={isTop && opening !== null}>
                {place ? (
                  <OpeningContext value={place === 'watch' ? opening : null}>
                    <PlacePage place={place} />
                  </OpeningContext>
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
      <KeptProgress />
      {turn.moves === 'closes' && <ClosingPicture key={top} page={top} onEnd={turn.end} />}
    </>
  )
}

interface LayerProps {
  name: string
  isTop: boolean
  /** What lies below it is still seen. */
  isClear: boolean
  children: ReactNode
}

/** One page over the whole room. It stays as it is while another one lies above it. */
function Layer({ name, isTop, isClear, children }: LayerProps) {
  const ground = usePageGround(name)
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
        backgroundColor: isClear ? undefined : ground,
      }}
    >
      <PageName value={name}>
        <Beneath value={isToned(name) ? 'toned' : 'plain'}>
          <IsCovered value={!isTop}>{children}</IsCovered>
        </Beneath>
      </PageName>
    </View>
  )
}

const Page = ({ foot, children }: { foot?: ReactNode; children: ReactNode }) => (
  <>
    <MovingPage>{children}</MovingPage>
    {foot}
  </>
)

/** What goes on, on the pages that do not show it themselves. A phone on its side has room for one of them. */
function Foot() {
  const { isLow } = useWindowShape()
  const isHeard = useListening() !== null
  return (
    <View>
      <Fade />
      {/* As wide as the rows of Settings and what is beside them. */}
      <View style={{ width: '100%', maxWidth: 712, alignSelf: 'center' }}>
        {!(isLow && isHeard) && <RunningNow />}
        <ListenLine />
      </View>
    </View>
  )
}

/** The same views in every window, so that nothing begins anew when a phone is turned or unfolded. */
function Parts({ place }: { place: BarPlace }) {
  const { hasRail } = useWindowShape()
  return (
    <View style={{ flex: 1, flexDirection: 'row' }}>
      {hasRail && <Rail place={place} />}
      <View style={{ flex: 1 }}>
        <Page foot={<BottomBar place={place} />}>
          <BarParts place={place} />
        </Page>
      </View>
    </View>
  )
}

function PlacePage({ place }: { place: Place }) {
  if (isInBar(place)) {
    return <Parts place={place} />
  }
  const Shown = PAGES[place]
  return (
    <Page foot={place !== 'search' && place !== 'watch' && <Foot />}>
      <Shown />
    </Page>
  )
}
