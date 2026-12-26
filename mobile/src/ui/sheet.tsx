import type { ReactElement, ReactNode } from 'react'
import { Modal, ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { RADIUS, useColours } from './colours'
import { Backdrop } from './dialog'
import { Heading } from './text'

interface SheetProps {
  /** Names it for screen readers. */
  label: string
  onClose: () => void
  /** What the back button of the phone does, when that is not closing. */
  onBack?: () => void
  children?: ReactNode
  /** Scrolls by itself, in place of the children. For a list that can be very long. */
  list?: ReactElement
  /** Stays in view while the rest scrolls. */
  footer?: ReactNode
}

/** Comes from the bottom, above the page that stays as it is. */
export function Sheet(props: SheetProps) {
  const { label, onClose, onBack = onClose, children, list, footer } = props
  const colours = useColours()
  const insets = useSafeAreaInsets()
  const width = { width: '100%', maxWidth: 640 } as const
  return (
    <Modal transparent statusBarTranslucent navigationBarTranslucent onRequestClose={onBack}>
      <View
        style={{
          flex: 1,
          justifyContent: 'flex-end',
          alignItems: 'center',
          paddingTop: insets.top + 24,
          paddingLeft: insets.left,
          paddingRight: insets.right,
        }}
      >
        <Backdrop onPress={onClose} />
        <View
          accessibilityViewIsModal
          accessibilityLabel={label}
          style={{
            ...width,
            maxHeight: '100%',
            overflow: 'hidden',
            borderTopLeftRadius: RADIUS.sheet,
            borderTopRightRadius: RADIUS.sheet,
            backgroundColor: colours.card,
          }}
        >
          {list ?? (
            <ScrollView
              style={{ flexGrow: 0, flexShrink: 1 }}
              contentContainerStyle={{
                padding: 16,
                paddingBottom: footer ? 16 : insets.bottom + 20,
                gap: 16,
              }}
              keyboardShouldPersistTaps="handled"
            >
              {children}
            </ScrollView>
          )}
          {footer && (
            <View
              style={{
                gap: 10,
                padding: 16,
                paddingTop: 10,
                paddingBottom: insets.bottom + 12,
                borderTopWidth: 1,
                borderTopColor: colours.border,
              }}
            >
              {footer}
            </View>
          )}
        </View>
      </View>
    </Modal>
  )
}

/** The first line of a sheet, with the button that closes it. */
export const SheetTitle = ({ title, children }: { title: string; children: ReactNode }) => (
  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
    <Heading style={{ flex: 1 }}>{title}</Heading>
    {children}
  </View>
)
