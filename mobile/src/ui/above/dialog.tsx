import { use, useEffect, useState, type ReactNode } from 'react'
import { Animated, Modal, ScrollView, useWindowDimensions, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { create } from 'zustand'
import { BACKDROP, RADIUS, useColours } from '../colours'
import { Apart } from '../rows/group'
import { AboveKeyboard, useBackBelowKeyboard } from '../keyboard'
import { hasMotion, springing } from '../motion'
import { IsCovered } from '../moving-page'
import { Pressable } from '../pressable'
import { OwnWidth } from '../room'
import { Heading } from '../text'

/** The page below, darkened or as it is. A touch on it closes what lies above. */
export const Backdrop = ({ onPress, isClear }: { onPress: () => void; isClear?: boolean }) => (
  <Pressable
    accessibilityElementsHidden
    importantForAccessibility="no"
    onPress={onPress}
    // Back does the same for a keyboard.
    focusable={false}
    isQuiet
    style={{
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: isClear ? undefined : BACKDROP,
    }}
  />
)

interface WindowProps {
  /** The back button of the phone. */
  onBack: () => void
  children: ReactNode
}

/**
 * Lies above the page. Android fades it in, and out again after it is gone from the app, so the page
 * below can be used at once.
 */
export function AboveWindow(props: WindowProps) {
  // It would lie above the page that covers its own.
  return use(IsCovered) ? null : <Window {...props} />
}

/** How many windows lie above the page. What moves by itself there stands still meanwhile. */
const useWindows = create(() => ({ count: 0 }))
export const useIsBelowWindow = () => useWindows(({ count }) => count > 0)
const addWindows = (more: 1 | -1) => useWindows.setState(({ count }) => ({ count: count + more }))

function Window({ onBack, children }: WindowProps) {
  // Android would make a new window for another kind of motion.
  const [animationType] = useState<'fade' | 'none'>(() => (hasMotion() ? 'fade' : 'none'))
  const back = useBackBelowKeyboard(onBack)
  useEffect(() => {
    addWindows(1)
    return () => addWindows(-1)
  }, [])
  return (
    <Modal
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      animationType={animationType}
      onRequestClose={back}
    >
      <Apart>
        <OwnWidth value={null}>
          <AboveKeyboard>{children}</AboveKeyboard>
        </OwnWidth>
      </Apart>
    </Modal>
  )
}

interface DialogProps {
  title: string
  onClose: () => void
  children: ReactNode
}

const DIALOG = 520

/** A question over the page. The back button and a touch beside it close it. */
export function Dialog({ title, onClose, children }: DialogProps) {
  const { ground } = useColours()
  const insets = useSafeAreaInsets()
  const room = Math.min(useWindowDimensions().width - 2 * 20, DIALOG)
  // It stands in the middle and belongs to no edge, so it only grows a little.
  const [scale] = useState(() => new Animated.Value(hasMotion() ? 0.96 : 1))
  useEffect(() => {
    if (hasMotion()) Animated.spring(scale, { toValue: 1, ...springing('page') }).start()
  }, [scale])
  return (
    <AboveWindow onBack={onClose}>
      <View
        style={{
          flex: 1,
          justifyContent: 'center',
          alignItems: 'center',
          padding: 20,
          paddingTop: insets.top + 20,
          paddingBottom: insets.bottom + 20,
        }}
      >
        <Backdrop onPress={onClose} />
        <Animated.View
          accessibilityViewIsModal
          style={{
            transform: [{ scale }],
            width: '100%',
            maxWidth: DIALOG,
            maxHeight: '100%',
            borderRadius: RADIUS.sheet,
            backgroundColor: ground,
          }}
        >
          <ScrollView
            contentContainerStyle={{ padding: 24, gap: 12 }}
            // Otherwise the first touch on a button would only close the keyboard.
            keyboardShouldPersistTaps="handled"
          >
            <OwnWidth value={room}>
              <Heading size="page">{title}</Heading>
              {children}
            </OwnWidth>
          </ScrollView>
        </Animated.View>
      </View>
    </AboveWindow>
  )
}
