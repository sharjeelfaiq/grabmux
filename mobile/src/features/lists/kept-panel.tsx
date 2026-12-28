import { FOLDER_LENGTH, type KeptList } from '@shared/api'
import {
  COLLECTION_FOR_NEW,
  FOLDER_NOTE,
  FOLLOW_NOTE,
  FOLLOW_TIMES,
  REMOVE_NOTE,
  useKeptChange,
} from '@shared/ui/lists/kept-lists'
import { useKeptStore } from '@shared/ui/lists/kept-store'
import { words } from '@shared/ui/common/words'
import { useState } from 'react'
import { View } from 'react-native'
import { askForNotifications } from '../app/notification-permission'
import { Button } from '../../ui/button'
import { Stack, Wrap } from '../../ui/layout'
import { Select } from '../../ui/select'
import { Sheet, SheetTitle } from '../../ui/sheet'
import { Switch } from '../../ui/switch'
import { Alert, Text } from '../../ui/text'
import { TextField } from '../../ui/text-field'
import { WordTabs } from '../../ui/word-tabs'
import { AllowExactStart } from '../queue/exact-start'
import { GeneralQuality } from '../video/general-quality'
import { Time } from '../queue/time'

/** The quality and the folder of a list that the user keeps. */
export function KeptPanel() {
  const list = useKeptStore((state) => state.changing)
  return list && <Change key={list.id} list={list} />
}

function Change({ list }: { list: KeptList }) {
  const kept = useKeptChange(list)
  const { title, folder, problem, close } = kept
  const [isAsked, setIsAsked] = useState(false)
  // What is saved by itself is told in a notification.
  const save = () =>
    void (kept.follow ? askForNotifications().then(kept.saveChange) : kept.saveChange())
  return (
    <Sheet
      label={title}
      onClose={close}
      footer={
        <>
          {problem && <Alert>{problem}</Alert>}
          <Button variant="default" disabled={!kept.canSave} onPress={save}>
            Save choice
          </Button>
        </>
      }
    >
      <SheetTitle title={title} onClose={close} />
      <GeneralQuality {...kept} />
      {kept.hasFolder && (
        <>
          <Stack gap={4}>
            <Text size="small" tone="muted">
              Folder in the save folder
            </Text>
            <TextField
              accessibilityLabel="Folder in the save folder"
              value={folder}
              maxLength={FOLDER_LENGTH}
              onChangeText={kept.nameFolder}
            />
          </Stack>
          <Text size="small" tone="muted">
            {FOLDER_NOTE}
          </Text>
        </>
      )}
      {kept.collections.length > 0 && (
        <Stack gap={4}>
          <Text size="small" tone="muted">
            {COLLECTION_FOR_NEW}
          </Text>
          <Select
            label={COLLECTION_FOR_NEW}
            options={kept.collections}
            value={kept.inCollection}
            onChange={kept.putInCollection}
          />
        </Stack>
      )}
      <FollowChoice />
      {isAsked ? (
        <Stack>
          <Alert>{REMOVE_NOTE}</Alert>
          <Wrap>
            <Button onPress={() => void kept.remove(list.id)}>Yes, remove list</Button>
            <Button onPress={() => setIsAsked(false)}>Keep it</Button>
          </Wrap>
        </Stack>
      ) : (
        <Wrap>
          <Button onPress={kept.showAll}>Show the whole list</Button>
          <Button onPress={() => setIsAsked(true)}>Remove list</Button>
        </Wrap>
      )}
    </Sheet>
  )
}

/** Whether and when the new videos of the list are saved by themselves. */
function FollowChoice() {
  const { follow, chooseFollow } = useKeptStore()
  return (
    <Stack gap={8}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
        <Text isBold style={{ flex: 1 }}>
          Save new videos by itself
        </Text>
        <Switch
          label="Save new videos by itself"
          isOn={follow !== null}
          onChange={(isOn) => chooseFollow(isOn ? {} : null)}
        />
      </View>
      <Text size="small" tone="muted">
        {FOLLOW_NOTE}
      </Text>
      {follow && (
        <>
          <View style={{ marginHorizontal: -20 }}>
            <WordTabs
              label="How often Grabmux looks"
              role="radio"
              choices={FOLLOW_TIMES}
              chosen={follow.every}
              onChange={(every) => chooseFollow({ every })}
            />
          </View>
          <Time name="Look at" time={follow.at} onChange={(at) => chooseFollow({ at })} />
          <Text size="small" tone="muted">
            {words.untilFollowed}
          </Text>
          <AllowExactStart />
        </>
      )}
    </Stack>
  )
}
