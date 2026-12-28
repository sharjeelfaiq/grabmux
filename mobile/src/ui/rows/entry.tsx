import type { ReactNode } from 'react'
import { View } from 'react-native'
import { Button } from '../button'
import { Wrap } from '../layout'
import { MenuButton, MenuGroup, MoreMenu } from '../above/more-menu'
import { Text } from '../text'
import { RowBox } from './group'

interface Deed {
  name: string
  /** For a screen reader, if the name alone says too little or too much. */
  label?: string
  isOff?: boolean
  isDeleting?: boolean
  run: () => void
}

interface EntryProps {
  title: string
  /** What can be done with it. Two of them stay in view, and the others are behind the three dots. */
  deeds: (Deed | '' | false | null | undefined)[]
  /** Its facts. */
  children: ReactNode
}
const IN_VIEW = 2

/** Something of a list that has buttons of its own, like a channel that is followed. */
export function Entry({ title, deeds, children }: EntryProps) {
  const all = deeds.filter((deed) => !!deed)
  const buttonOf = ({ name, label = `${name}: ${title}`, isOff, isDeleting, run }: Deed) => ({
    children: name,
    accessibilityLabel: label,
    disabled: isOff,
    isDeleting,
    onPress: run,
  })
  return (
    <RowBox>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
        <View style={{ flex: 1 }}>
          <Text isBold numberOfLines={2}>
            {title}
          </Text>
          {children}
        </View>
        {all.length > IN_VIEW && (
          <View style={{ marginTop: -10, marginRight: -12 }}>
            <MoreMenu title={title}>
              <MenuGroup name="Change">
                {all.slice(IN_VIEW).map((deed) => (
                  <MenuButton key={deed.name} {...buttonOf(deed)} />
                ))}
              </MenuGroup>
            </MoreMenu>
          </View>
        )}
      </View>
      <Wrap>
        {all.slice(0, IN_VIEW).map((deed) => (
          <Button key={deed.name} isSmall {...buttonOf(deed)} />
        ))}
      </Wrap>
    </RowBox>
  )
}
