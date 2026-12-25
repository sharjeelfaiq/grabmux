import type { ReactNode } from 'react'
import { Modal, Pressable, ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useColours } from './colours'
import { Heading } from './text'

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
        <Pressable
          accessibilityElementsHidden
          importantForAccessibility="no"
          onPress={onClose}
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.55)',
          }}
        />
        <View
          accessibilityViewIsModal
          style={{
            width: '100%',
            maxWidth: 568,
            maxHeight: '100%',
            borderWidth: 1,
            borderRadius: 4,
            borderColor: colours.input,
            backgroundColor: colours.card,
          }}
        >
          <ScrollView contentContainerStyle={{ padding: 20, gap: 12 }}>
            <Heading style={{ fontSize: 21, lineHeight: 26 }}>{title}</Heading>
            {children}
          </ScrollView>
        </View>
      </View>
    </Modal>
  )
}
