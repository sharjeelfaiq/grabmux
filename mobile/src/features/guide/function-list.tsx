import {
  HOW_IT_WORKS,
  NOTHING_FOUND,
  SEARCH_EXAMPLE,
  useFunctionList,
  type FunctionRow,
  type Place,
} from '@shared/ui/guide/function-list'
import { useState, type ComponentRef } from 'react'
import { Pressable, View } from 'react-native'
import { Button } from '../../ui/button'
import { RADIUS, useColours } from '../../ui/colours'
import { Icon } from '../../ui/icon'
import { Wrap } from '../../ui/layout'
import { Group } from '../../ui/line'
import { WaysList } from '../watch/ways-list'
import { Alert, Status, Text } from '../../ui/text'
import { TextField } from '../../ui/text-field'

interface FunctionListProps {
  goTo: (place: Place) => void
  /** Where the line is that was open at first. A hint leads there, and it can be far down. */
  onFound: (line: ComponentRef<typeof View>) => void
}

/** Everything that Grabmux can do, in groups. Each line unfolds and says where the function is. */
export function FunctionList({ goTo, onFound }: FunctionListProps) {
  const { words, type, groups } = useFunctionList('phone')
  return (
    <>
      <TextField
        accessibilityLabel="Search the functions"
        placeholder={SEARCH_EXAMPLE}
        value={words}
        onChangeText={type}
        autoCorrect={false}
      />
      {groups.length === 0 && <Status tone="muted">{NOTHING_FOUND}</Status>}
      <View>
        {groups.map(({ title, rows }) => (
          <Group key={title} title={title}>
            {rows.map((row) => (
              <FunctionLine key={row.id} row={row} goTo={goTo} onFound={onFound} />
            ))}
          </Group>
        ))}
      </View>
    </>
  )
}

function FunctionLine({ row, goTo, onFound }: FunctionListProps & { row: FunctionRow }) {
  const { name, text, isOpen, toggle } = row
  const colours = useColours()
  const [wasOpen] = useState(isOpen)
  return (
    <View ref={(line) => void (wasOpen && line && onFound(line))}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${name}. ${text}`}
        accessibilityState={{ expanded: isOpen }}
        onPress={toggle}
      >
        {({ pressed }) => (
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 12,
              minHeight: 56,
              marginHorizontal: -8,
              paddingHorizontal: 8,
              paddingVertical: 8,
              borderRadius: RADIUS.medium,
              backgroundColor: pressed ? colours.muted : undefined,
            }}
          >
            <View style={{ flex: 1 }}>
              <Text isBold>{name}</Text>
              <Text size="small" tone="muted">
                {text}
              </Text>
            </View>
            <View style={isOpen && { transform: [{ rotate: '90deg' }] }}>
              <Icon name="next" size={18} colour="muted-foreground" />
            </View>
          </View>
        )}
      </Pressable>
      {isOpen && <Where row={row} goTo={goTo} />}
    </View>
  )
}

type WhereProps = Pick<FunctionListProps, 'goTo'> & { row: FunctionRow }

function Where({ row: { id, steps, where, place, open }, goTo }: WhereProps) {
  const [problem, setProblem] = useState<string | null>(null)
  const openGuide = async () => setProblem(await grabmux.openWebsite({ page: 'help' }))
  return (
    <View style={{ gap: 10, paddingTop: 4, paddingBottom: 16 }}>
      {steps?.map((step, index) => (
        <View key={step} accessible style={{ flexDirection: 'row', gap: 14 }}>
          <Text isBold style={{ fontVariant: ['tabular-nums'] }}>
            {index + 1}
          </Text>
          <Text style={{ flex: 1 }}>{step}</Text>
        </View>
      )) ?? <Text>{where}</Text>}
      {id === 'watch' && <WaysList />}
      <Wrap>
        {place && <Button onPress={() => goTo(place)}>{open}</Button>}
        <Button variant="plain" onPress={() => void openGuide()}>
          {HOW_IT_WORKS}
        </Button>
      </Wrap>
      {problem && <Alert>{problem}</Alert>}
    </View>
  )
}
