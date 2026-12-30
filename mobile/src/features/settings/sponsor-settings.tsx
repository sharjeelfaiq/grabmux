import type { Settings } from '@shared/api'
import {
  SPONSOR_CREDIT,
  SPONSOR_NOTICE,
  SPONSOR_WISHES,
  SPONSORS_NOTE,
  useSponsorKinds,
  useSponsorSettings,
} from '@shared/ui/settings/sponsor-settings'
import { Button } from '../../ui/button'
import { Choice } from '../../ui/choice'
import { Wrap } from '../../ui/layout'
import { Select } from '../../ui/select'
import { Status, Text } from '../../ui/text'
import { Note, SettingLine } from '../../ui/rows/line'
import { Rows } from '../../ui/rows/group'

/** What happens with the parts of a video that viewers have marked. */
export function SponsorSettings({ settings }: { settings: Settings }) {
  const { asked, choose, agree, decline } = useSponsorSettings()
  const kinds = useSponsorKinds()
  return (
    <SettingLine
      name="Sponsor parts"
      value={SPONSOR_WISHES.find(({ value }) => value === settings.sponsorParts)?.label}
    >
      <Select
        label="Sponsor parts"
        options={SPONSOR_WISHES}
        value={asked ?? settings.sponsorParts}
        onChange={choose}
      />
      <Note>{SPONSORS_NOTE}</Note>
      {asked && (
        <>
          <Status>{SPONSOR_NOTICE.text}</Status>
          <Wrap>
            <Button variant="default" onPress={() => void agree()}>
              {SPONSOR_NOTICE.yes}
            </Button>
            <Button onPress={decline}>{SPONSOR_NOTICE.no}</Button>
          </Wrap>
        </>
      )}
      {kinds.length > 0 && (
        <Rows>
          {kinds.map(({ kind, name, isChosen, toggle }) => (
            <Choice key={kind} isMany label={name} isChosen={isChosen} onChoose={toggle}>
              <Text>{name}</Text>
            </Choice>
          ))}
        </Rows>
      )}
      {kinds.length > 0 && (
        <Text size="small" tone="muted">
          {SPONSOR_CREDIT}
        </Text>
      )}
    </SettingLine>
  )
}
