import type { ReactNode } from 'react'
import { ScrollView, View } from 'react-native'
import { useColours } from '../ui/colours'
import { Heading } from '../ui/text'

interface PageLayoutProps {
  title: string
  /** Hidden for a page whose content says enough. */
  titleStyle?: 'normal' | 'big' | 'hidden'
  /** Above the title. */
  before?: ReactNode
  children: ReactNode
  /** Stays in view while the page scrolls. */
  footer?: ReactNode
}

export function PageLayout(props: PageLayoutProps) {
  const { title, titleStyle = 'normal', before, children, footer } = props
  const colours = useColours()
  const isBig = titleStyle === 'big'
  return (
    <>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: 16, paddingBottom: 24, alignItems: 'center' }}
        keyboardShouldPersistTaps="handled"
        accessibilityLabel={titleStyle === 'hidden' ? title : undefined}
      >
        <View style={{ width: '100%', maxWidth: 720 }}>
          {before}
          {titleStyle !== 'hidden' && (
            <Heading
              style={[
                { marginBottom: 14 },
                isBig && { fontSize: 31, lineHeight: 34, marginTop: 6, marginBottom: 12 },
              ]}
            >
              {title}
            </Heading>
          )}
          {children}
        </View>
      </ScrollView>
      {footer && (
        <View
          style={{
            alignItems: 'center',
            borderTopWidth: 1,
            borderTopColor: colours.border,
            paddingHorizontal: 16,
            paddingVertical: 10,
          }}
        >
          <View style={{ width: '100%', maxWidth: 720 }}>{footer}</View>
        </View>
      )}
    </>
  )
}
