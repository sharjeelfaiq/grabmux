import { SITES } from '@shared/sites'
import { useAppStore } from '@shared/ui/app-store'
import { createSavedSessions, SIGN_INS_NOTE } from '@shared/ui/sign-in'
import { useEffect, useState } from 'react'
import { Button } from '../../ui/button'
import { Lines } from '../../ui/layout'
import { Alert, Text } from '../../ui/text'
import { Row } from '../rows'

/** Only the sites with a sign-in that can be deleted. */
export function SignInSettings() {
  const [useSavedSessions] = useState(createSavedSessions)
  const { saved, failed, load, remove } = useSavedSessions()
  const openPage = useAppStore((state) => state.openPage)
  useEffect(() => void load(), [load])
  return (
    <>
      <Text tone="muted">{SIGN_INS_NOTE}</Text>
      <Lines>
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
      </Lines>
      <Button style={{ alignSelf: 'flex-start' }} onPress={() => openPage('sites')}>
        Which sites work
      </Button>
    </>
  )
}
