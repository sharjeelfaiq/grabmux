import { NO_FILTER } from '@shared/list-filter'
import { isByDate } from '@shared/list-link'
import { isAlone } from '@shared/ui/extra-choices'
import { useListStore } from '@shared/ui/list-store'
import { useListTexts } from '@shared/ui/list-texts'
import { ORDERS, periodChoices } from '@shared/ui/list-view'
import { useState, type ReactNode } from 'react'
import { View, type TextInputProps } from 'react-native'
import { Button } from '../ui/button'
import { Choice } from '../ui/choice'
import { Stack, Wrap } from '../ui/layout'
import { Select } from '../ui/select'
import { Alert, Status, Text } from '../ui/text'
import { TextField } from '../ui/text-field'
import { useUnfolded } from '../ui/unfolded'
import { ListExtras, OnlyExtras } from './extra-picker'
import { FailureMessage } from './failure-message'
import { GeneralQuality } from './general-quality'
import { closePanel } from './panel-parts'
import { PresetBar } from './preset-bar'

/** How the videos of a list are saved, and which of them. What is seldom needed opens with a button. */
export function ListChoices() {
  const [isOpen, setIsOpen] = useUnfolded()
  const list = useListStore()
  const { of, kept, tickAll, tickNew, tickFirst, changeFilter } = list
  const { view, savedBefore } = useListTexts()
  return (
    <>
      <PresetBar choices={list} isGeneral isOnlySound={list.isOnlySound} />
      {isAlone(list) ? (
        <OnlyExtras choices={list} isOnlySound={list.isOnlySound} />
      ) : (
        <GeneralQuality {...list} />
      )}
      <ListExtras choices={list} isOnlySound={list.isOnlySound} />
      <Wrap>
        {isByDate(of) &&
          !kept &&
          [10, 50].map((count) => (
            <Button key={count} isSmall onPress={() => tickFirst(count)}>
              Newest {count}
            </Button>
          ))}
        {savedBefore && (
          <Button isSmall onPress={tickNew}>
            New ones
          </Button>
        )}
        <Button isSmall onPress={() => tickAll(true)}>
          All
        </Button>
        <Button isSmall onPress={() => tickAll(false)}>
          None
        </Button>
        <Button
          isSmall
          accessibilityState={{ expanded: isOpen }}
          onPress={() => setIsOpen(!isOpen)}
        >
          Filter and order
        </Button>
      </Wrap>
      {isOpen && <Fields />}
      {view.canClear && (
        <Wrap>
          {view.matching && <Status isBold>{view.matching}</Status>}
          <Button isSmall onPress={() => changeFilter(NO_FILTER)}>
            Clear filter
          </Button>
        </Wrap>
      )}
      <Missing />
      {savedBefore && (
        <Text size="small" tone="muted">
          {savedBefore}
        </Text>
      )}
    </>
  )
}

function Fields() {
  const { of, kept, entries, filter, changeFilter, isComplete, isNumbered, number } = useListStore()
  const { order, changeOrder } = useListStore()
  const { view, order: numbered } = useListTexts()
  return (
    <Stack>
      <Field
        label="Words in the title"
        value={filter.words}
        onChangeText={(words) => changeFilter({ words })}
      />
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <Field
          label="Shortest, in minutes"
          inputMode="decimal"
          value={filter.shortest}
          onChangeText={(shortest) => changeFilter({ shortest })}
        />
        <Field
          label="Longest, in minutes"
          inputMode="decimal"
          value={filter.longest}
          onChangeText={(longest) => changeFilter({ longest })}
        />
      </View>
      {view.problem && <Alert>{view.problem}</Alert>}
      <Titled title="Date">
        <Select
          label="Date"
          value={filter.period}
          options={periodChoices(entries, filter)}
          onChange={(period) => changeFilter({ period })}
        />
      </Titled>
      {/* The places are known when the whole list is there. */}
      {isComplete && (
        <Titled title="Order">
          <Select label="Order" value={order} options={ORDERS[of]} onChange={changeOrder} />
        </Titled>
      )}
      {/* The numbers would begin again with each new video. */}
      {!kept && (
        <Choice isMany isChosen={isNumbered} onChoose={() => number(!isNumbered)}>
          <Text style={{ flex: 1 }}>{numbered}</Text>
        </Choice>
      )}
      <Places />
    </Stack>
  )
}

/** Ticks the videos with these numbers. */
function Places() {
  const tickPlaces = useListStore((list) => list.tickPlaces)
  const [text, setText] = useState('')
  const [isWrong, setIsWrong] = useState(false)
  const submit = () => setIsWrong(!tickPlaces(text))
  return (
    <Stack gap={8}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 12 }}>
        <Field
          label="Only these numbers"
          placeholder="5 to 20"
          value={text}
          onChangeText={(typed) => {
            setText(typed)
            setIsWrong(false)
          }}
          onSubmitEditing={submit}
        />
        <Button isSmall disabled={text.trim() === ''} onPress={submit}>
          Tick these
        </Button>
      </View>
      {isWrong && <Alert>Write the numbers like 5 to 20, or 1, 4, 9.</Alert>}
    </Stack>
  )
}

function Titled({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={{ gap: 4 }}>
      <Text size="small" tone="muted">
        {title}
      </Text>
      {children}
    </View>
  )
}

function Field({ label, ...props }: TextInputProps & { label: string }) {
  return (
    <View style={{ flex: 1 }}>
      <Titled title={label}>
        <TextField accessibilityLabel={label} {...props} />
      </Titled>
    </View>
  )
}

/** What the list did not tell, and how to find it out. */
function Missing() {
  const { readMissing, stopReading, readProblem } = useListStore()
  const { missing, reading, notes } = useListTexts().view
  const readOn = () => void readMissing()
  return (
    <>
      {readProblem && (
        <FailureMessage
          failure={readProblem}
          onTryAgain={readOn}
          onReadAgain={readOn}
          onAnotherLink={closePanel}
        />
      )}
      {missing && !readProblem && (
        <>
          <Text>{missing.text}</Text>
          <Wrap>
            <Button isSmall onPress={readOn}>
              {missing.button}
            </Button>
          </Wrap>
        </>
      )}
      {reading && (
        <Wrap>
          <Status>{reading}</Status>
          <Button isSmall onPress={stopReading}>
            Stop
          </Button>
        </Wrap>
      )}
      {notes.map((note) => (
        <Text key={note} size="small" tone="muted">
          {note}
        </Text>
      ))}
    </>
  )
}
