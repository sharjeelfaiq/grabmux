import type { Settings } from '@shared/api'
import {
  SPONSOR_CREDIT,
  SPONSOR_NOTICE,
  SPONSOR_WISHES,
  SPONSORS_NOTE,
  useSponsorKinds,
  useSponsorSettings,
} from '@shared/ui/settings/sponsor-settings'
import { Buttons, Note, SettingLine } from '../../ui/rows/line'
import { Button } from '@/ui/button'
import { TickRow } from '@/ui/choice'
import { PickOne } from './pick-one'

const NAME = 'Sponsor parts'

/** What happens with the parts of a video that viewers have marked. */
export function SponsorSettings({ settings }: { settings: Settings }) {
  const { asked, choose, agree, decline } = useSponsorSettings()
  const kinds = useSponsorKinds()
  return (
    <SettingLine
      name={NAME}
      value={SPONSOR_WISHES.find(({ value }) => value === settings.sponsorParts)?.label}
    >
      <PickOne
        label={NAME}
        choices={SPONSOR_WISHES}
        chosen={asked ?? settings.sponsorParts}
        onChange={choose}
      />
      <Note>{SPONSORS_NOTE}</Note>
      {asked && (
        <div role="status" className="space-y-3">
          <p className="max-w-[62ch]">{SPONSOR_NOTICE.text}</p>
          <Buttons>
            <Button variant="default" onClick={() => void agree()}>
              {SPONSOR_NOTICE.yes}
            </Button>
            <Button onClick={decline}>{SPONSOR_NOTICE.no}</Button>
          </Buttons>
        </div>
      )}
      {kinds.length > 0 && (
        <>
          <ul
            aria-label="What counts as such a part"
            className="grid gap-0.5 overflow-clip rounded-lg sm:grid-cols-2"
          >
            {kinds.map(({ kind, name, isChosen, toggle }) => (
              <li key={kind}>
                <TickRow checked={isChosen} onChange={toggle}>
                  {name}
                </TickRow>
              </li>
            ))}
          </ul>
          <Note>{SPONSOR_CREDIT}</Note>
        </>
      )}
    </SettingLine>
  )
}
