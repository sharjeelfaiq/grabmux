import {
  HOW_IT_WORKS,
  NOTHING_FOUND,
  SEARCH_EXAMPLE,
  useFunctionList,
  type FunctionRow,
  type Place,
} from '@shared/ui/guide/function-list'
import { useEffect, useState, type ComponentRef } from 'react'
import { Animated, View } from 'react-native'
import { Button } from '../../ui/button'
import { Icon } from '../../ui/icon'
import { Wrap } from '../../ui/layout'
import { hasMotion, springing } from '../../ui/motion'
import { Group, RowBox, RowButton, RowWords } from '../../ui/rows/group'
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
      <View style={{ gap: 14 }}>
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
  const [wasOpen] = useState(isOpen)
  return (
    <View style={{ gap: 2 }} ref={(line) => void (wasOpen && line && onFound(line))}>
      <RowButton
        accessibilityRole="button"
        accessibilityLabel={`${name}. ${text}`}
        accessibilityState={{ expanded: isOpen }}
        onPress={toggle}
      >
        <RowWords name={name} note={text} />
        <TurningArrow isOpen={isOpen} />
      </RowButton>
      {isOpen && <Where row={row} goTo={goTo} />}
    </View>
  )
}

/** Shows to the side, and down while the row is open. */
function TurningArrow({ isOpen }: { isOpen: boolean }) {
  const [turn] = useState(() => new Animated.Value(Number(isOpen)))
  useEffect(() => {
    const toValue = Number(isOpen)
    if (hasMotion()) Animated.spring(turn, { ...springing('page'), toValue }).start()
    else turn.setValue(toValue)
  }, [turn, isOpen])
  const rotate = turn.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '90deg'] })
  return (
    <Animated.View style={{ transform: [{ rotate }] }}>
      <Icon name="next" size={18} colour="muted-foreground" />
    </Animated.View>
  )
}

type WhereProps = Pick<FunctionListProps, 'goTo'> & { row: FunctionRow }

function Where({ row: { id, steps, where, place, open }, goTo }: WhereProps) {
  const [problem, setProblem] = useState<string | null>(null)
  const openGuide = async () => setProblem(await grabmux.openWebsite({ page: 'help' }))
  return (
    <RowBox>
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
    </RowBox>
  )
}
