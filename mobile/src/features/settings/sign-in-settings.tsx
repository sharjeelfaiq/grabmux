import { SITES } from '@shared/facts/sites/sites'
import { createSavedSessions, SIGN_INS_NOTE } from '@shared/ui/sign-in/sign-in'
import { useEffect, useState } from 'react'
import { Button } from '../../ui/button'
import { Alert, Text } from '../../ui/text'
import { Row } from '../../ui/rows/row'
import { SettingLine } from '../../ui/rows/line'

/** Only the sites with a sign-in that can be deleted. */
export function SignInSettings() {
  const [useSavedSessions] = useState(createSavedSessions)
  const { saved, failed, load, remove } = useSavedSessions()
  useEffect(() => void load(), [load])
  return (
    <SettingLine name="Sign-ins" value={saved.map((site) => SITES[site]).join(', ') || 'None'}>
      <Text tone="muted">{SIGN_INS_NOTE}</Text>
      {saved.map((site) => (
        <Row
          key={site}
          name={`${SITES[site]} sign-in`}
          note={`A sign-in is saved on this phone. It is encrypted and sent only to ${SITES[site]}.`}
        >
          <Button
            accessibilityLabel={`Delete sign-in: ${SITES[site]}`}
            onPress={() => void remove(site)}
          >
            Delete sign-in
          </Button>
          {failed === site && (
            <Alert>The sign-in could not be deleted. Close Grabmux, open it and try again.</Alert>
          )}
        </Row>
      ))}
    </SettingLine>
  )
}
