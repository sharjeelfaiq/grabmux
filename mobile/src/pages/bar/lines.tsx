import { useUndoStore } from '@shared/ui/common/undo-store'
import { useIsChoosing } from '@shared/ui/saved/choice-store'
import { useEffect, useRef, type ReactNode } from 'react'
import { View } from 'react-native'
import { create } from 'zustand'
import type { BarPlace } from '../../features/app/place-store'
import { UndoBar } from '../../features/app/undo-bar'
import { ListenLine } from '../../features/listen/listen-line'
import { ChoiceBar } from '../../features/saved/choosing'
import { StatusSaveBar, useHasStatusNews } from '../../features/statuses/status-save-bar'
import { useWindowShape } from '../../ui/room'
import { HeldName } from './held-name'

export const GAP = 8
/** How high the bar is and how far from the lower edge. */
export const BAR = { height: 64, edge: 12 }
export const LOW_BAR = { height: 48, edge: 8 }

/** So much of the end of a page is behind the bar. */
export function useBarRoom(): number {
  const { hasRail, isLow } = useWindowShape()
  if (hasRail) return 0
  const { height, edge } = isLow ? LOW_BAR : BAR
  return height + edge + 28
}

/** How high the lines above the bar are together: what was removed, what is chosen, what is heard. */
const useLinesHeight = create(() => 0)
/** So much room the pages leave at their end, so that the bar and such lines cover nothing. */
export const useBarSpace = (): number => {
  const bar = useBarRoom()
  const lines = useLinesHeight()
  return Math.max(bar, 28) + (lines > 0 ? lines + GAP : 0)
}

/** What stands above the bar, or at the end of a page without one. A phone on its side has room for one of them. */
export function Lines({ place }: { place: BarPlace }) {
  const { isLow } = useWindowShape()
  const isRemoved = useUndoStore(({ removal }) => removal !== null)
  const isChoosing = useIsChoosing()
  const hasNews = useHasStatusNews()
  const choice =
    place === 'saved' && isChoosing ? (
      <ChoiceBar key="choice" />
    ) : (
      place === 'statuses' && hasNews && <StatusSaveBar key="statuses" />
    )
  const all = [isRemoved && <UndoBar key="undo" />, choice, <ListenLine key="listen" isCard />]
  return (
    <>
      <Measured place={place}>{isLow ? all.find(Boolean) : all}</Measured>
      <HeldName />
    </>
  )
}

/** Tells the pages its height. While a part is open its room never gets less, or a page would jump at its end. */
function Measured({ place, children }: { place: BarPlace; children: ReactNode }) {
  const height = useRef(0)
  useEffect(() => useLinesHeight.setState(height.current, true), [place])
  return (
    <View
      testID="lines-above-bar"
      pointerEvents="box-none"
      onLayout={({ nativeEvent }) => {
        height.current = nativeEvent.layout.height
        useLinesHeight.setState((most) => Math.max(most, height.current), true)
      }}
      style={{ gap: GAP }}
    >
      {children}
    </View>
  )
}
