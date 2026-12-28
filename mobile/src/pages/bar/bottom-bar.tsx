import { useAppStore } from '@shared/ui/app/app-store'
import { STATUS_NAME } from '@shared/facts/statuses/status'
import type { IconName } from '@shared/ui/common/icons'
import { amountText, percentOf } from '@shared/ui/downloads/progress-text'
import { useWaitingCount } from '@shared/ui/home'
import { useRunningNow } from '@shared/ui/downloads/running-now'
import { useHistoryStore } from '@shared/ui/saved/history-store'
import { savedLabel, seeSaved, useNewSaved } from '@shared/ui/saved/new-saved'
import { useEffect, useRef, type ReactNode } from 'react'
import { useWindowDimensions, View, type ViewProps } from 'react-native'
import { create } from 'zustand'
import {
  BAR_WORDS,
  paste,
  showPart,
  showStatuses,
  usePassing,
  type BarPlace,
} from '../../features/app/place-store'
import { useStatusStore } from '../../features/statuses/status-store'
import { RADIUS, useColours } from '../../ui/colours'
import { Fade } from '../../ui/fade'
import { Icon } from '../../ui/icon'
import { Answer, Ground, Pressable } from '../../ui/pressable'
import { ProgressBar } from '../../ui/progress/line'
import { Text } from '../../ui/text'
import { ListenLine } from '../../features/listen/listen-line'
import { StatusSaveBar } from '../../features/statuses/status-save-bar'
import { ChoiceBar } from '../../features/saved/choosing'
import { goToTop } from '../../features/saved/list-page'
import { UndoBar } from '../../features/app/undo-bar'
import { MARK, useBarMark } from './bar-mark'
import { HeldName, useHolding } from './held-name'

const HEIGHT = 64
const EDGE = 12
/** So much room the pages leave at their end, so that the bar covers nothing. */
const BAR_SPACE = HEIGHT + EDGE + 28
const GAP = 8
/** How high the lines above the bar are together: what was removed, what is chosen, what is heard. */
const useLinesHeight = create(() => 0)
/** More of it while such lines cover the end of the page too. */
export const useBarSpace = (): number => {
  const lines = useLinesHeight()
  return BAR_SPACE + (lines > 0 ? lines + GAP : 0)
}
/** Letters in the bar grow with those of the phone, but only as far as there is room. */
const useLargest = () => {
  const { width } = useWindowDimensions()
  return width < 340 ? 1 : width < 380 ? 1.1 : 1.25
}
/** They lie above the page. In the dark theme their lighter ground says so. */
const ABOVE = { elevation: 3 }

/** The parts of the app beside each other, and the button that begins everything. */
export function BottomBar({ place }: { place: BarPlace }) {
  // The mark goes along with a swipe.
  const marked = usePassing() ?? place
  const colours = useColours()
  const isNarrow = useWindowDimensions().width < 380
  const hasStatuses = useStatusStore(({ apps }) => apps.length > 0)
  const { mark, place: placeOf } = useBarMark()
  return (
    <>
      <Fade height={BAR_SPACE} solidAt="40%" />
      <View
        pointerEvents="box-none"
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: EDGE,
          alignItems: 'center',
          paddingHorizontal: isNarrow ? EDGE : 16,
        }}
      >
        <View pointerEvents="box-none" style={{ width: '100%', maxWidth: 520, gap: GAP }}>
          <Lines place={place}>
            <UndoBar />
            {place === 'saved' && <ChoiceBar />}
            {place === 'statuses' && <StatusSaveBar />}
            <ListenLine isCard />
          </Lines>
          <HeldName />
          <View style={{ flexDirection: 'row', gap: GAP }}>
            <View
              accessibilityRole="tablist"
              style={{
                flex: 1,
                flexDirection: 'row',
                height: HEIGHT,
                paddingHorizontal: isNarrow ? 4 : 8,
                borderRadius: HEIGHT / 2,
                backgroundColor: colours.ground,
                ...ABOVE,
              }}
            >
              {mark}
              <SavedTab
                isOn={marked === 'saved'}
                isOpen={place === 'saved'}
                {...placeOf('saved')}
              />
              {hasStatuses && (
                <Tab
                  icon="statuses"
                  place="statuses"
                  label={STATUS_NAME}
                  isOn={marked === 'statuses'}
                  isOpen={place === 'statuses'}
                  onPress={showStatuses}
                  {...placeOf('statuses')}
                />
              )}
              <DownloadingTab
                isOn={marked === 'downloading'}
                isOpen={place === 'downloading'}
                {...placeOf('downloading')}
              />
            </View>
            <PasteButton isNarrow={isNarrow} />
          </View>
        </View>
      </View>
    </>
  )
}

/** Tells the pages its height. While a part is open its room never gets less, or a page would jump at its end. */
function Lines({ place, children }: { place: BarPlace; children: ReactNode }) {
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

interface TabProps extends Pick<ViewProps, 'onLayout'> {
  place: BarPlace
  icon: IconName
  /** What a screen reader says in place of the name. */
  label?: string
  isOn: boolean
  isOpen: boolean
  onPress: () => void
  /** In place of the icon. */
  sign?: ReactNode
  /** At the lower edge. */
  children?: ReactNode
}

/** Pressed while it is open, it goes to the beginning of its page. */
function Tab(props: TabProps) {
  const { place, icon, label, isOn, isOpen, onPress, onLayout, sign, children } = props
  const name = BAR_WORDS[place]
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityLabel={label ?? name}
      accessibilityState={{ selected: isOn }}
      onPress={() => {
        onPress()
        if (isOpen) goToTop(place)
      }}
      {...useHolding(name)}
      onLayout={onLayout}
      isDrawnInside
      style={{ flexGrow: 1, minHeight: 48, paddingTop: MARK.top, alignItems: 'center' }}
    >
      <>
        <View
          style={{
            height: MARK.height,
            minWidth: MARK.width,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Answer radius={MARK.height / 2} hasGround />
          {sign ?? (
            <Icon
              name={icon}
              colour={isOn ? 'foreground' : 'muted-foreground'}
              weight={isOn ? 2.4 : 1.8}
            />
          )}
        </View>
        <Text
          isBold
          tone={isOn ? 'normal' : 'muted'}
          numberOfLines={1}
          maxFontSizeMultiplier={useLargest()}
          size="label"
        >
          {name}
        </Text>
        {children}
      </>
    </Pressable>
  )
}

type PartProps = Pick<TabProps, 'isOn' | 'isOpen' | 'onLayout'>

/** A quiet point says that something was saved since Saved was open. */
function SavedTab({ isOn, isOpen, onLayout }: PartProps) {
  const colours = useColours()
  const items = useHistoryStore((state) => state.items)
  const fresh = useNewSaved()
  useEffect(() => {
    if (isOpen) seeSaved()
  }, [isOpen, items])
  const count = isOpen ? 0 : fresh
  return (
    <Tab
      icon="saved"
      place="saved"
      label={savedLabel(count)}
      isOn={isOn}
      isOpen={isOpen}
      onPress={() => showPart('saved')}
      onLayout={onLayout}
    >
      {count > 0 && (
        <View
          testID="new-saved"
          style={{
            position: 'absolute',
            // Beside the icon, which is in the middle.
            left: '50%',
            marginLeft: 13,
            top: MARK.top + 3,
            width: 9,
            height: 9,
            borderRadius: 5,
            backgroundColor: colours.foreground,
          }}
        />
      )}
    </Tab>
  )
}

/** Says on the other parts how far the download is, and on every part how many videos wait. */
function DownloadingTab({ isOn, isOpen, onLayout }: PartProps) {
  const colours = useColours()
  const running = useRunningNow()
  const waiting = useWaitingCount()
  const open = () => showPart('downloading')
  const largest = useLargest()
  // Its own page says so in large letters.
  if (running && !isOpen) {
    const { progress } = running
    const amount = percentOf(progress) === null ? '…' : amountText(progress)
    return (
      <Tab
        icon="downloading"
        place="downloading"
        label={`Downloading, ${amountText(progress)}`}
        isOn={isOn}
        isOpen={isOpen}
        onPress={open}
        onLayout={onLayout}
        sign={
          <Text
            isBold
            numberOfLines={1}
            maxFontSizeMultiplier={largest}
            size="large"
            style={{ fontVariant: ['tabular-nums'] }}
          >
            {amount}
          </Text>
        }
      >
        <View style={{ position: 'absolute', width: 48, bottom: 3 }}>
          <ProgressBar percent={percentOf(progress) ?? 0} />
        </View>
      </Tab>
    )
  }
  return (
    <Tab
      icon="downloading"
      place="downloading"
      label={waiting > 0 ? `Downloading, ${waiting} in the list` : 'Downloading'}
      isOn={isOn}
      isOpen={isOpen}
      onPress={open}
      onLayout={onLayout}
      sign={
        waiting > 0 ? (
          <>
            <Icon
              name="downloading"
              colour={isOn ? 'foreground' : 'muted-foreground'}
              weight={isOn ? 2.4 : 1.8}
            />
            <View
              style={{
                position: 'absolute',
                // Beside the arrow, which is in the middle.
                left: MARK.width / 2 + 3,
                top: 2,
                minWidth: 16,
                paddingHorizontal: 4,
                borderRadius: 8,
                alignItems: 'center',
                backgroundColor: colours.foreground,
              }}
            >
              <Text isBold tone="onChosen" maxFontSizeMultiplier={1} size="label">
                {waiting > 99 ? '99+' : waiting}
              </Text>
            </View>
          </>
        ) : undefined
      }
    />
  )
}

/** Yellow, because it begins everything. Until the user has read what they agree to, that is the yellow button. */
function PasteButton({ isNarrow }: { isNarrow: boolean }) {
  const colours = useColours()
  const isMain = useAppStore(({ settings }) => settings?.noticeRead !== false)
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={BAR_WORDS.paste}
      accessibilityHint="Reads the link that you copied. Without one, you can type or search."
      onPress={() => void paste()}
      {...useHolding(BAR_WORDS.paste)}
      isDrawnInside
      style={{ minHeight: HEIGHT }}
    >
      <Ground
        ground={isMain ? 'signal' : 'page'}
        radius={RADIUS.large}
        pressedRadius={RADIUS.medium}
        style={{
          flex: 1,
          minWidth: 88,
          // The words beside it need all the room of a small phone.
          paddingHorizontal: isNarrow ? 10 : 14,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 6,
          backgroundColor: isMain ? colours.primary : colours.ground,
          ...ABOVE,
        }}
      >
        <Icon name="paste" colour={isMain ? 'primary-foreground' : 'foreground'} />
        <Text
          isBold
          tone={isMain ? 'onSignal' : 'normal'}
          numberOfLines={1}
          maxFontSizeMultiplier={useLargest()}
        >
          {BAR_WORDS.paste}
        </Text>
      </Ground>
    </Pressable>
  )
}
