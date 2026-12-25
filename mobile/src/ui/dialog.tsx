import type { ReactNode } from 'react'
import { Modal, Pressable, ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { BACKDROP, RADIUS, useColours } from './colours'
import { Heading } from './text'

/** The page below, darkened. A touch on it closes what lies above. */
export const Backdrop = ({ onPress }: { onPress: () => void }) => (
  <Pressable
    accessibilityElementsHidden
    importantForAccessibility="no"
    onPress={onPress}
    style={{
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: BACKDROP,
    }}
  />
)

interface DialogProps {
  title: string
  onClose: () => void
  children: ReactNode
}

/** A question over the page. The back button and a touch beside it close it. */
export function Dialog({ title, onClose, children }: DialogProps) {
  const colours = useColours()
  const insets = useSafeAreaInsets()
  return (
    <Modal transparent statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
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
        <View
          accessibilityViewIsModal
          style={{
            width: '100%',
            maxWidth: 520,
            maxHeight: '100%',
            borderRadius: RADIUS.sheet,
            backgroundColor: colours.card,
          }}
        >
          <ScrollView contentContainerStyle={{ padding: 20, gap: 12 }}>
            <Heading>{title}</Heading>
            {children}
          </ScrollView>
        </View>
      </View>
    </Modal>
  )
}
