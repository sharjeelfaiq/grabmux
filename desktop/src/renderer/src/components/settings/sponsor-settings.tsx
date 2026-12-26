import { useAppStore } from '@shared/ui/app-store'
import {
  SPONSOR_CREDIT,
  SPONSOR_NOTICE,
  SPONSOR_WISHES,
  SPONSORS_NOTE,
  useSponsorKinds,
  useSponsorSettings,
} from '@shared/ui/sponsor-settings'
import { Row } from '@/components/rows'
import { Button } from '@/components/ui/button'
import { Tick } from '@/components/ui/tick'
import { PickOne } from './pick-one'

const NAME = 'Sponsor parts'

/** What happens with the parts of a video that viewers have marked. */
export function SponsorSettings() {
  const settings = useAppStore((state) => state.settings)
  const { asked, choose, agree, decline } = useSponsorSettings()
  const kinds = useSponsorKinds()
  if (!settings) return null
  return (
    <Row
      name={NAME}
      note={kinds.length > 0 ? `${SPONSORS_NOTE} ${SPONSOR_CREDIT}` : SPONSORS_NOTE}
      control={
        <PickOne
          label={NAME}
          choices={SPONSOR_WISHES}
          chosen={asked ?? settings.sponsorParts}
          onChange={choose}
        />
      }
    >
      {asked && (
        <div role="status" className="my-2 space-y-3 rounded-lg bg-muted p-4">
          <p>{SPONSOR_NOTICE.text}</p>
          <div className="flex flex-wrap gap-2">
            <Button variant="default" onClick={() => void agree()}>
              {SPONSOR_NOTICE.yes}
            </Button>
            <Button onClick={decline}>{SPONSOR_NOTICE.no}</Button>
          </div>
        </div>
      )}
      {kinds.length > 0 && (
        <ul aria-label="What counts as such a part" className="grid gap-x-6 sm:grid-cols-2">
          {kinds.map(({ kind, name, isChosen, toggle }) => (
            <li key={kind}>
              <label className="flex min-h-10 cursor-pointer items-center gap-3">
                <Tick checked={isChosen} onChange={toggle} />
                {name}
              </label>
            </li>
          ))}
        </ul>
      )}
    </Row>
  )
}
