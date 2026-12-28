import { FOLDER_LENGTH } from '@shared/api'
import { useFollowTimes } from '@shared/ui/lists/follow-texts'
import {
  COLLECTION_FOR_NEW,
  FOLDER_NOTE,
  useKeepList,
  useKeptChange,
} from '@shared/ui/lists/kept-lists'
import { words } from '@shared/ui/common/words'
import { View } from 'react-native'
import { Button } from '../../ui/button'
import { Stack } from '../../ui/layout'
import { Select } from '../../ui/select'
import { Sheet, SHEET_PADDING, SheetTitle } from '../../ui/sheet'
import { Alert, Text } from '../../ui/text'
import { TextField } from '../../ui/text-field'
import { WordTabs } from '../../ui/word-tabs'
import { AllowExactStart } from '../app/exact-start'
import { askForNotifications } from '../app/notification-permission'
import { Time } from '../queue/time'
import { GeneralQuality } from '../video/general-quality'
import { closePanel } from '../video/panel-parts'

type Step = NonNullable<ReturnType<typeof useKeepList>['step']>

/** Chooses how the open list is followed. It takes the place of the list until then. */
export function FollowStep({ list, leave, follow }: Step) {
  const kept = useKeptChange(list)
  const { name } = useKeepList()
  return (
    <Sheet
      label={name}
      onBack={leave}
      onClose={closePanel}
      footer={
        <>
          {kept.problem && <Alert>{kept.problem}</Alert>}
          <Button
            variant="default"
            isLarge
            disabled={!kept.canSave}
            onPress={() => void saveWish(kept.follow !== null, follow)}
          >
            Follow
          </Button>
        </>
      }
    >
      <SheetTitle title={name} onBack={leave} onClose={closePanel} />
      <Text>{kept.title}</Text>
      <FollowTimes />
      <NewVideos kept={kept} />
    </Sheet>
  )
}

/** What is saved by itself is told in a notification. */
export const saveWish = async (isByItself: boolean, save: () => Promise<void>): Promise<void> => {
  if (isByItself) await askForNotifications()
  await save()
}

/** Whether and when the new videos of a list are saved by themselves. */
export function FollowTimes() {
  const { name, choices, chosen, choose, note, time } = useFollowTimes()
  return (
    <Stack gap={8}>
      <Text isBold accessibilityRole="header">
        {name}
      </Text>
      <View style={{ marginHorizontal: -SHEET_PADDING }}>
        <WordTabs label={name} role="radio" choices={choices} chosen={chosen} onChange={choose} />
      </View>
      {time && <Time name={time.name} time={time.at} onChange={time.choose} />}
      <Text size="small" tone="muted">
        {note}
      </Text>
      {time && (
        <>
          <Text size="small" tone="muted">
            {words.untilFollowed}
          </Text>
          <AllowExactStart />
        </>
      )}
    </Stack>
  )
}

const FOLDER = 'Folder in the save folder'

/** The quality of the new videos, and where they go. */
export function NewVideos({ kept }: { kept: ReturnType<typeof useKeptChange> }) {
  return (
    <>
      <GeneralQuality {...kept} />
      {kept.hasFolder && (
        <>
          <Stack gap={4}>
            <Text size="small" tone="muted">
              {FOLDER}
            </Text>
            <TextField
              accessibilityLabel={FOLDER}
              value={kept.folder}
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
    </>
  )
}
