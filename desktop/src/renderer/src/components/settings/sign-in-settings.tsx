import { useEffect, useState } from 'react'
import { SITES } from '@shared/sites'
import { Row, Rows } from '@/components/rows'
import { Button } from '@/components/ui/button'
import { useAppStore } from '@shared/ui/app-store'
import { createSavedSessions, SIGN_INS_NOTE } from '@shared/ui/sign-in'

/** Only the sites with a sign-in that can be deleted. */
export function SignInSettings() {
  const [useSavedSessions] = useState(createSavedSessions)
  const { saved, failed, load, remove } = useSavedSessions()
  const openPage = useAppStore((state) => state.openPage)
  useEffect(() => void load(), [load])
  return (
    <div className="space-y-4">
      <p className="max-w-[62ch] text-muted-foreground">{SIGN_INS_NOTE}</p>
      {saved.length > 0 && (
        <Rows>
          {saved.map((site) => (
            <Row
              key={site}
              name={`${SITES[site]} sign-in`}
              note={`A sign-in is saved on this PC. It is encrypted and sent only to ${SITES[site]}.`}
              control={
                <Button
                  aria-label={`Delete sign-in: ${SITES[site]}`}
                  onClick={() => void remove(site)}
                >
                  Delete sign-in
                </Button>
              }
            >
              {failed === site && (
                <p role="alert" className="text-destructive">
                  The sign-in could not be deleted. Close Grabmux, open it and try again.
                </p>
              )}
            </Row>
          ))}
        </Rows>
      )}
      <Button onClick={() => openPage('sites')}>Which sites work</Button>
    </div>
  )
}
