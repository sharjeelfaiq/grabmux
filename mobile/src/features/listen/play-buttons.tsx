import { STEP_SECONDS, useListenStore } from '@shared/ui/listen/listen-store'
import type { useListening } from '@shared/ui/listen/listen-view'
import { useWindowDimensions, View } from 'react-native'
import { Button } from '../../ui/button'
import { RADIUS, useColours } from '../../ui/colours'
import { Icon, IconButton } from '../../ui/icon'
import { Ground, Pressable } from '../../ui/pressable'

const SIZE = 72
/** Of the sign for pause. The one for play is round. */
const PAUSE_CORNERS = 20
/** With less room for each letter, the two steps stand below the others. */
const NARROW = 300

/** Playing and going on, in the large view of the player. */
export function PlayButtons({ heard }: { heard: NonNullable<ReturnType<typeof useListening>> }) {
  const { at, show, step } = useListenStore()
  const { width, fontScale } = useWindowDimensions()
  const isTight = width / fontScale < NARROW
  const back = (
    <Step label={`Back ${STEP_SECONDS} seconds`} onPress={() => step(-STEP_SECONDS)}>
      {`−${STEP_SECONDS} s`}
    </Step>
  )
  const forward = (
    <Step label={`Forward ${STEP_SECONDS} seconds`} onPress={() => step(STEP_SECONDS)}>
      {`+${STEP_SECONDS} s`}
    </Step>
  )
  return (
    <View style={{ gap: 8 }}>
      <View
        style={{
          ...{ flexDirection: 'row', alignItems: 'center', gap: 6, marginHorizontal: -8 },
          justifyContent: isTight ? 'space-evenly' : 'center',
        }}
      >
        <IconButton
          name="before"
          label="The one before"
          disabled={!heard.hasBefore}
          onPress={() => show(at - 1)}
        />
        {!isTight && back}
        <PlayButton />
        {!isTight && forward}
        <IconButton
          name="after"
          label="The next one"
          disabled={!heard.hasNext}
          onPress={() => show(at + 1)}
        />
      </View>
      {isTight && (
        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 6 }}>
          {back}
          {forward}
        </View>
      )}
    </View>
  )
}

/** Round for play, and with corners for pause. So its shape says too which one it is. */
function PlayButton() {
  const { isPaused, turn } = useListenStore()
  const { primary } = useColours()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={isPaused ? 'Play' : 'Pause'}
      onPress={turn}
      isDrawnInside
    >
      <Ground
        radius={isPaused ? SIZE / 2 : PAUSE_CORNERS}
        pressedRadius={RADIUS.medium}
        ground="signal"
        style={{
          ...{ width: SIZE, height: SIZE, alignItems: 'center', justifyContent: 'center' },
          backgroundColor: primary,
        }}
      >
        <Icon name={isPaused ? 'play' : 'pause'} size={32} colour="primary-foreground" />
      </Ground>
    </Pressable>
  )
}

interface StepProps {
  /** What a screen reader says. */
  label: string
  onPress: () => void
  children: string
}
const Step = ({ label, onPress, children }: StepProps) => (
  <Button
    isLarge
    isNarrow
    accessibilityLabel={label}
    onPress={onPress}
    style={{ flexGrow: 1, flexShrink: 1, maxWidth: 96 }}
  >
    {children}
  </Button>
)
