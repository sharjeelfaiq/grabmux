import { STATUS_NAME } from '@shared/facts/statuses/status'
import type { IconName } from '@shared/ui/common/icons'
import { useListenStore } from '@shared/ui/listen/listen-store'
import { amountText, percentOf } from '@shared/ui/downloads/progress-text'
import { useWaitingCount } from '@shared/ui/home'
import { useRunningNow } from '@shared/ui/downloads/running-now'
import { useHistoryStore } from '@shared/ui/saved/history-store'
import { savedLabel, seeSaved, useNewSaved } from '@shared/ui/saved/new-saved'
import { useEffect, type ReactNode } from 'react'
import { Pressable, useWindowDimensions, View } from 'react-native'
import {
  BAR_WORDS,
  paste,
  showPart,
  showStatuses,
  usePassing,
  type BarPlace,
} from '../features/app/place-store'
import { useStatusStore } from '../features/statuses/status-store'
import { RADIUS, useColours } from '../ui/colours'
import { Icon } from '../ui/icon'
import { ProgressBar } from '../ui/progress'
import { Text } from '../ui/text'
import { LISTEN_LINE_HEIGHT, ListenLine } from '../features/listen/listen-line'
import { StatusSaveBar } from '../features/statuses/status-save-bar'
import { ChoiceBar } from '../features/saved/choosing'
import { goToTop } from '../features/saved/list-page'
import { UndoBar } from '../features/app/undo-bar'

const HEIGHT = 64
const EDGE = 12
/** So much room the pages leave at their end, so that the bar covers nothing. */
const BAR_SPACE = HEIGHT + EDGE + 28
/** More of it while the line of the player stands above the bar. */
export const useBarSpace = (): number =>
  BAR_SPACE + (useListenStore(({ list }) => list !== null) ? LISTEN_LINE_HEIGHT + 8 : 0)
/** Letters in the bar grow with those of the phone, but only as far as there is room. */
const LARGEST = 1.25

/** The parts of the app beside each other, and the button that begins everything. */
export function BottomBar({ place }: { place: BarPlace }) {
  // The mark goes along with a swipe.
  const marked = usePassing() ?? place
  const colours = useColours()
  const isNarrow = useWindowDimensions().width < 380
  const hasStatuses = useStatusStore(({ apps }) => apps.length > 0)
  return (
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
      <View pointerEvents="box-none" style={{ width: '100%', maxWidth: 520, gap: 8 }}>
        <UndoBar />
        {place === 'saved' && <ChoiceBar />}
        {place === 'statuses' && <StatusSaveBar />}
        <ListenLine isCard />
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <View
            accessibilityRole="tablist"
            style={{
              flex: 1,
              flexDirection: 'row',
              height: HEIGHT,
              paddingHorizontal: 8,
              borderRadius: RADIUS.full,
              backgroundColor: colours.ground,
              boxShadow: '0 2px 8px rgba(0, 0, 0, 0.18)',
            }}
          >
            <SavedTab isOn={marked === 'saved'} isOpen={place === 'saved'} />
            {hasStatuses && (
              <Tab
                icon="statuses"
                place="statuses"
                label={STATUS_NAME}
                isOn={marked === 'statuses'}
                isOpen={place === 'statuses'}
                onPress={showStatuses}
              />
            )}
            <DownloadingTab isOn={marked === 'downloading'} isOpen={place === 'downloading'} />
          </View>
          <PasteButton />
        </View>
      </View>
    </View>
  )
}

interface TabProps {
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
function Tab({ place, icon, label, isOn, isOpen, onPress, sign, children }: TabProps) {
  const name = BAR_WORDS[place]
  const colours = useColours()
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityLabel={label ?? name}
      accessibilityState={{ selected: isOn }}
      onPress={() => {
        onPress()
        if (isOpen) goToTop(place)
      }}
      style={{ flexGrow: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center' }}
    >
      {({ pressed }) => (
        <>
          <View
            style={{
              height: 32,
              minWidth: 56,
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: RADIUS.full,
              backgroundColor: isOn ? colours.chosen : pressed ? colours.muted : undefined,
            }}
          >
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
            maxFontSizeMultiplier={LARGEST}
            style={{ fontSize: 12, lineHeight: 17 }}
          >
            {name}
          </Text>
          {children}
        </>
      )}
    </Pressable>
  )
}

/** A quiet point says that something was saved since Saved was open. */
function SavedTab({ isOn, isOpen }: { isOn: boolean; isOpen: boolean }) {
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
    >
      {count > 0 && (
        <View
          testID="new-saved"
          style={{
            position: 'absolute',
            // Beside the icon, which is in the middle.
            left: '50%',
            marginLeft: 13,
            top: 10,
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

/** Says on every part how far the download is, or how many videos wait. */
function DownloadingTab({ isOn, isOpen }: Pick<TabProps, 'isOn' | 'isOpen'>) {
  const colours = useColours()
  const running = useRunningNow()
  const waiting = useWaitingCount()
  const open = () => showPart('downloading')
  if (running) {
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
        sign={
          <Text
            isBold
            numberOfLines={1}
            maxFontSizeMultiplier={LARGEST}
            style={{ fontSize: 19, lineHeight: 26, fontVariant: ['tabular-nums'] }}
          >
            {amount}
          </Text>
        }
      >
        <View style={{ position: 'absolute', left: 8, right: 8, bottom: 0 }}>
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
                // Beside the arrow, which is in the middle of 48 dp.
                left: 29,
                top: 0,
                minWidth: 18,
                paddingHorizontal: 5,
                borderRadius: 9,
                alignItems: 'center',
                backgroundColor: colours.foreground,
              }}
            >
              <Text
                isBold
                tone="onChosen"
                maxFontSizeMultiplier={1}
                style={{ fontSize: 11, lineHeight: 17 }}
              >
                {waiting > 99 ? '99+' : waiting}
              </Text>
            </View>
          </>
        ) : undefined
      }
    />
  )
}

function PasteButton() {
  const colours = useColours()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={BAR_WORDS.paste}
      accessibilityHint="Reads the link that you copied. Without one, you can type or search."
      onPress={() => void paste()}
      style={({ pressed }) => ({
        minWidth: 88,
        minHeight: HEIGHT,
        paddingHorizontal: 18,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
        borderRadius: pressed ? RADIUS.medium : 20,
        boxShadow: '0 2px 8px rgba(0, 0, 0, 0.18)',
        backgroundColor: pressed ? colours['primary-hover'] : colours.primary,
      })}
    >
      <Icon name="paste" size={20} colour="primary-foreground" />
      <Text isBold tone="onSignal" numberOfLines={1} maxFontSizeMultiplier={LARGEST}>
        {BAR_WORDS.paste}
      </Text>
    </Pressable>
  )
}
