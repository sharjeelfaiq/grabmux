import type { HistorySearch } from '@shared/ui/history-list'
import { isWhole } from '@shared/ui/history-view'
import { useState } from 'react'
import { View } from 'react-native'
import { Button } from '../ui/button'
import { Choice } from '../ui/choice'
import { useColours } from '../ui/colours'
import { IconButton } from '../ui/icon'
import { CloseIcon } from '../ui/more-menu'
import { Sheet, SheetTitle } from '../ui/sheet'
import { Text } from '../ui/text'

/** Which of many saved videos are shown, and in which order. */
export function OrderButton({ search }: { search: HistorySearch }) {
  const { view, places, orders, change } = search
  const colours = useColours()
  const [isOpen, setIsOpen] = useState(false)
  const close = () => setIsOpen(false)
  const isUsual = isWhole(view)
  return (
    <>
      <View style={{ marginRight: 8 }}>
        <IconButton
          name="order"
          label={isUsual ? 'Order and site' : 'Order and site, changed'}
          onPress={() => setIsOpen(true)}
        />
        {!isUsual && (
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              top: 9,
              right: 9,
              width: 9,
              height: 9,
              borderRadius: 5,
              backgroundColor: colours.primary,
            }}
          />
        )}
      </View>
      {isOpen && (
        <Sheet
          label="Order and site"
          onClose={close}
          footer={
            <Button variant="default" onPress={close}>
              Done
            </Button>
          }
        >
          <SheetTitle title="Order">
            <CloseIcon onPress={close} />
          </SheetTitle>
          <View accessibilityRole="radiogroup" accessibilityLabel="Order">
            {orders.map(({ value, label }) => (
              <Choice
                key={value}
                isChosen={value === view.order}
                onChoose={() => change({ order: value })}
              >
                <Text>{label}</Text>
              </Choice>
            ))}
          </View>
          {places.length > 0 && (
            <View accessibilityRole="radiogroup" accessibilityLabel="Site">
              <Text isBold accessibilityRole="header">
                Site
              </Text>
              {places.map(({ value, label }) => (
                <Choice
                  key={value}
                  isChosen={value === view.place}
                  onChoose={() => change({ place: value })}
                >
                  <Text>{label}</Text>
                </Choice>
              ))}
            </View>
          )}
        </Sheet>
      )}
    </>
  )
}
