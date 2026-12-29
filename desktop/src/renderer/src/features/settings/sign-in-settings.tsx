import { useEffect, useState } from 'react'
import { SITES } from '@shared/facts/sites/sites'
import { Note, Row, SettingLine } from '../../ui/rows/line'
import { Alert } from '../../ui/notice'
import { Button } from '@/ui/button'
import { createSavedSessions, SIGN_INS_NOTE } from '@shared/ui/sign-in/sign-in'

/** Only the sites with a sign-in that can be deleted. */
export function SignInSettings() {
  const [useSavedSessions] = useState(createSavedSessions)
  const { saved, failed, load, remove } = useSavedSessions()
  useEffect(() => void load(), [load])
  return (
    <SettingLine name="Sign-ins" value={saved.map((site) => SITES[site]).join(', ') || 'None'}>
      <Note>{SIGN_INS_NOTE}</Note>
      {saved.map((site) => (
        <Row
          key={site}
          name={`${SITES[site]} sign-in`}
          note={`A sign-in is saved on this PC. It is encrypted and sent only to ${SITES[site]}.`}
          control={
            <Button aria-label={`Delete sign-in: ${SITES[site]}`} onClick={() => void remove(site)}>
              Delete sign-in
            </Button>
          }
        >
          {failed === site && (
            <Alert>The sign-in could not be deleted. Close Grabmux, open it and try again.</Alert>
          )}
        </Row>
      ))}
    </SettingLine>
  )
}
