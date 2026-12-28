import { NO_FILTER } from '@shared/facts/lists/list-filter'
import { isByDate } from '@shared/facts/lists/list-link'
import { isAlone } from '@shared/ui/video/extra-choices'
import { generalText } from '@shared/ui/video/general-quality'
import { useListStore } from '@shared/ui/lists/list-store'
import { useListTexts } from '@shared/ui/lists/list-texts'
import { ORDERS, periodChoices } from '@shared/ui/lists/list-view'
import { useState, type ReactNode } from 'react'
import { View, type TextInputProps } from 'react-native'
import { Button } from '../../ui/button'
import { Choice } from '../../ui/choice'
import { IconButton } from '../../ui/icon'
import { Stack, Wrap } from '../../ui/layout'
import { LineButton } from '../../ui/rows/line-button'
import { Select } from '../../ui/select'
import { Alert, Status, Text } from '../../ui/text'
import { TextField } from '../../ui/text-field'
import { ListExtras, OnlyExtras } from '../video/extra-picker'
import { FailureMessage } from '../problems/failure-message'
import { GeneralQuality } from '../video/general-quality'
import { OptionPage } from '../video/option-steps'
import { closePanel } from '../video/panel-parts'
import { PresetBar } from '../video/preset-bar'

export type ListStep = 'quality' | 'filter'

/** How the videos of a list are saved, and which of them. What is seldom needed is a step further. */
export function ListChoices({ open }: { open: (step: ListStep) => void }) {
  const list = useListStore()
  const { of, kept, tickAll, tickNew, tickFirst, changeFilter } = list
  const { view, savedBefore } = useListTexts()
  return (
    <>
      <LineButton name="Quality" value={generalText(list)} onPress={() => open('quality')} />
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', marginRight: -12 }}>
        <Wrap style={{ flex: 1, gap: 0, marginLeft: -8 }}>
          <Button variant="plain" onPress={() => tickAll(true)}>
            All
          </Button>
          <Button variant="plain" onPress={() => tickAll(false)}>
            None
          </Button>
          {savedBefore && (
            <Button variant="plain" onPress={tickNew}>
              New ones
            </Button>
          )}
          {isByDate(of) &&
            !kept &&
            [10, 50].map((count) => (
              <Button key={count} variant="plain" onPress={() => tickFirst(count)}>
                Newest {count}
              </Button>
            ))}
        </Wrap>
        <IconButton name="order" label="Filter and order" onPress={() => open('filter')} />
      </View>
      {view.canClear && (
        <Wrap>
          {view.matching && <Status isBold>{view.matching}</Status>}
          <Button variant="plain" onPress={() => changeFilter(NO_FILTER)}>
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

interface ListStepPageProps {
  step: ListStep
  onBack: () => void
}

/** One of the two steps. What is chosen there counts at once. */
export function ListStepPage({ step, onBack }: ListStepPageProps) {
  const { matching } = useListTexts().view
  const isFilter = step === 'filter'
  return (
    <OptionPage
      title={isFilter ? 'Filter and order' : 'Quality'}
      depth={1}
      note={isFilter ? matching : null}
      onBack={onBack}
      onClose={closePanel}
    >
      {isFilter ? <Fields /> : <Quality />}
    </OptionPage>
  )
}

function Quality() {
  const list = useListStore()
  const about = { choices: list, isOnlySound: list.isOnlySound }
  return (
    <>
      <PresetBar isGeneral {...about} />
      {isAlone(list) ? <OnlyExtras {...about} /> : <GeneralQuality {...list} />}
      <ListExtras {...about} />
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
        <Button disabled={text.trim() === ''} onPress={submit}>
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
            <Button onPress={readOn}>{missing.button}</Button>
          </Wrap>
        </>
      )}
      {reading && (
        <Wrap>
          <Status>{reading}</Status>
          <Button onPress={stopReading}>Stop</Button>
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
