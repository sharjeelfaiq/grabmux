import { useAppStore } from '@shared/ui/app/app-store'
import { STATUS_NAME } from '@shared/facts/statuses/status'
import type { IconName } from '@shared/ui/common/icons'
import { amountText, percentOf } from '@shared/ui/downloads/progress-text'
import { useWaitingCount } from '@shared/ui/home'
import { useRunningNow } from '@shared/ui/downloads/running-now'
import { useHistoryStore } from '@shared/ui/saved/history-store'
import { savedLabel, seeSaved, useNewSaved } from '@shared/ui/saved/new-saved'
import { useEffect, type ReactNode } from 'react'
import { useWindowDimensions, View, type ViewProps } from 'react-native'
import {
  BAR_WORDS,
  paste,
  showPart,
  showStatuses,
  usePassing,
  type BarPlace,
} from '../../features/app/place-store'
import { goToTop } from '../../features/saved/list-page'
import { useStatusStore } from '../../features/statuses/status-store'
import { RADIUS, useColours } from '../../ui/colours'
import { Icon } from '../../ui/icon'
import { Answer, Ground, Pressable } from '../../ui/pressable'
import { ProgressBar } from '../../ui/progress/line'
import { Text } from '../../ui/text'
import { MARK, useBarMark, type BarShape } from './bar-mark'
import { useHolding } from './held-name'

/** Letters in the bar grow with those of the phone, but only as far as there is room. */
const useLargest = (shape: BarShape) => {
  const { width } = useWindowDimensions()
  if (shape === 'rail') return 1.15
  return width < 340 ? 1 : width < 380 ? 1.1 : 1.25
}

interface TabsProps {
  place: BarPlace
  shape: BarShape
}

/** The parts of the app beside each other or below each other, with a mark at the open one. */
export function Tabs({ place, shape }: TabsProps) {
  // The mark goes along with a swipe.
  const marked = usePassing() ?? place
  const hasStatuses = useStatusStore(({ apps }) => apps.length > 0)
  const { mark, place: placeOf } = useBarMark(shape)
  const about = (name: BarPlace) => ({
    ...{ shape, isOn: marked === name, isOpen: place === name },
    ...placeOf(name),
  })
  return (
    <>
      {mark}
      <SavedTab {...about('saved')} />
      {hasStatuses && (
        <Tab
          icon="statuses"
          place="statuses"
          label={STATUS_NAME}
          onPress={showStatuses}
          {...about('statuses')}
        />
      )}
      <DownloadingTab {...about('downloading')} />
      {/* Android shows what was just copied over the other end of the bar for some seconds. In a column it is at the top. */}
      {shape !== 'rail' && <PasteButton shape={shape} />}
    </>
  )
}

interface PartProps extends Pick<ViewProps, 'onLayout'> {
  shape: BarShape
  isOn: boolean
  isOpen: boolean
}

interface TabProps extends PartProps {
  place: BarPlace
  icon: IconName
  /** What a screen reader says in place of the name. */
  label?: string
  onPress: () => void
  /** In place of the icon. */
  sign?: ReactNode
  /** At the upper right corner of the sign. */
  badge?: ReactNode
  /** At the lower edge. */
  children?: ReactNode
}

/** Pressed while it is open, it goes to the beginning of its page. */
function Tab(props: TabProps) {
  const { shape, place, icon, label, isOn, isOpen, onPress, onLayout, sign, badge, children } =
    props
  const name = BAR_WORDS[place]
  const isLow = shape === 'low'
  const { width, height, top } = MARK[shape]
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
      style={{
        minHeight: shape === 'rail' ? 64 : 48,
        alignItems: 'center',
        // Beside each other they are all as wide.
        ...(shape !== 'rail' && { flex: 1 }),
        ...(isLow
          ? { flexDirection: 'row', justifyContent: 'center', gap: 6 }
          : { paddingTop: top }),
      }}
    >
      <>
        {isLow && <Answer radius={height / 2} inset={{ y: top }} hasGround />}
        {/* A sign goes when a download ends. React Native would lose a finger that comes down on it just then. */}
        <View
          pointerEvents="none"
          style={{ height, minWidth: width, alignItems: 'center', justifyContent: 'center' }}
        >
          {!isLow && <Answer radius={height / 2} hasGround />}
          {sign ?? (
            <Icon
              name={icon}
              colour={isOn ? 'foreground' : 'muted-foreground'}
              weight={isOn ? 2.4 : 1.8}
            />
          )}
          {badge && (
            // Beside the sign, which is in the middle.
            <View style={{ position: 'absolute', left: width / 2 + 3, top: isLow ? 6 : 2 }}>
              {badge}
            </View>
          )}
        </View>
        <Text
          isBold
          tone={isOn ? 'normal' : 'muted'}
          numberOfLines={1}
          maxFontSizeMultiplier={useLargest(shape)}
          size="label"
        >
          {name}
        </Text>
        {children}
      </>
    </Pressable>
  )
}

/** A quiet point says that something was saved since Saved was open. */
function SavedTab(props: PartProps) {
  const { isOpen } = props
  const colours = useColours()
  const items = useHistoryStore((state) => state.items)
  const fresh = useNewSaved()
  useEffect(() => {
    if (isOpen) seeSaved()
  }, [isOpen, items])
  const count = isOpen ? 0 : fresh
  return (
    <Tab
      {...props}
      icon="saved"
      place="saved"
      label={savedLabel(count)}
      onPress={() => showPart('saved')}
      badge={
        count > 0 && (
          <View
            testID="new-saved"
            style={{
              ...{ width: 9, height: 9, margin: 1, marginLeft: 10, borderRadius: 5 },
              backgroundColor: colours.foreground,
            }}
          />
        )
      }
    />
  )
}

/** Says on the other parts how far the download is, and on every part how many videos wait. */
function DownloadingTab(props: PartProps) {
  const colours = useColours()
  const running = useRunningNow()
  const waiting = useWaitingCount()
  const largest = useLargest(props.shape)
  const about = {
    ...props,
    icon: 'downloading',
    place: 'downloading',
    onPress: () => showPart('downloading'),
  } as const
  // Its own page says so in large letters.
  if (running && !props.isOpen) {
    const { progress } = running
    const amount = percentOf(progress) === null ? '…' : amountText(progress)
    return (
      <Tab
        {...about}
        label={`Downloading, ${amountText(progress)}`}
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
        <View pointerEvents="none" style={{ position: 'absolute', width: 48, bottom: 3 }}>
          <ProgressBar percent={percentOf(progress) ?? 0} />
        </View>
      </Tab>
    )
  }
  return (
    <Tab
      {...about}
      label={waiting > 0 ? `Downloading, ${waiting} in the list` : 'Downloading'}
      badge={
        waiting > 0 && (
          <View
            style={{
              ...{ minWidth: 16, paddingHorizontal: 4, borderRadius: 8, alignItems: 'center' },
              backgroundColor: colours.foreground,
            }}
          >
            <Text isBold tone="onChosen" maxFontSizeMultiplier={1} size="label">
              {waiting > 99 ? '99+' : waiting}
            </Text>
          </View>
        )
      }
    />
  )
}

/** The ground of Paste. In the bar it fills its place but for a little around it. */
const PASTE = {
  // Its sign and its word stand as high as those beside it.
  bar: { width: '100%', maxWidth: 76, height: 54, paddingTop: 6, gap: 4 },
  low: { width: '100%', maxWidth: 140, height: 40, flexDirection: 'row', gap: 6 },
  rail: { width: 72, minHeight: 64, gap: 2 },
} as const

/** Yellow, because it begins everything. Until the user has read what they agree to, that is the yellow button. */
export function PasteButton({ shape }: { shape: BarShape }) {
  const colours = useColours()
  const isMain = useAppStore(({ settings }) => settings?.noticeRead !== false)
  const isRail = shape === 'rail'
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={BAR_WORDS.paste}
      accessibilityHint="Reads the link that you copied. Without one, you can type or search."
      onPress={() => void paste()}
      {...useHolding(BAR_WORDS.paste)}
      isDrawnInside
      style={{
        ...{ minHeight: 48, alignItems: 'center', justifyContent: 'center' },
        ...(!isRail && { flex: 1, paddingHorizontal: 4 }),
      }}
    >
      <Ground
        ground={isMain ? 'signal' : 'page'}
        radius={RADIUS.large}
        pressedRadius={RADIUS.medium}
        style={{
          ...PASTE[shape],
          ...{ alignItems: 'center', justifyContent: shape === 'bar' ? 'flex-start' : 'center' },
          backgroundColor: isMain ? colours.primary : colours.row,
        }}
      >
        <Icon name="paste" colour={isMain ? 'primary-foreground' : 'foreground'} />
        <Text
          isBold
          tone={isMain ? 'onSignal' : 'normal'}
          numberOfLines={1}
          maxFontSizeMultiplier={useLargest(shape)}
          size={isRail ? 'small' : 'label'}
        >
          {BAR_WORDS.paste}
        </Text>
      </Ground>
    </Pressable>
  )
}
