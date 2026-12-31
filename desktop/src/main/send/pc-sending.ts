import { app } from 'electron'
import { hostname } from 'node:os'
import { ListeningSide } from '@shared/backend/send/listening-side'
import type { SendOptions } from '@shared/backend/send/sending'
import type { SecretFiles } from '@shared/backend/sign-in/session-store'
import { sha256 } from '../engines/record'
import { loadIdentity } from './certificate'
import { openDoor } from './door'

/** Sending as the installed app does it. Nothing listens before the user opens it. */
export function createPcSending(
  options: Omit<SendOptions, 'name' | 'kind' | 'sumOf' | 'keepAwake'> & {
    keepAwake: (hasWork: boolean) => void
  },
  secrets: SecretFiles,
  /** Where the key of this PC is kept. */
  file: string,
): ListeningSide {
  const identity = () => loadIdentity(secrets, file)
  // Window tests play the phone on the same computer. The packaged app ignores this.
  const host = app.isPackaged ? undefined : process.env['GRABMUX_TEST_PHONE']
  return new ListeningSide(
    {
      ...{ ...options, name: hostname(), kind: 'pc', sumOf: sha256 },
      keepAwake: (step) => options.keepAwake(step === 'moving'),
    },
    (side) => openDoor(side, { identity, ...(host && { test: { host } }) }),
  )
}
