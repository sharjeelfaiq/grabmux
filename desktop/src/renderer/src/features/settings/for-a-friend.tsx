import { useState } from 'react'
import { DOWNLOAD_PAGE } from '@shared/app-info'
import { FOR_A_FRIEND } from '@shared/facts/app/for-a-friend'
import { FUNCTIONS } from '@shared/facts/app/functions'
import { Button } from '@/ui/button'
import { Buttons, Note, SettingLine } from '@/ui/rows/line'
import { QrCode } from '@/features/send/qr-code'

/** A sentence to copy, and a code for the phone of somebody who is there. Grabmux sends nothing itself. */
export function ForAFriend() {
  const [isCopied, setIsCopied] = useState(false)
  const copy = () => void grabmux.copyForFriend().then(() => setIsCopied(true))
  return (
    <SettingLine name={FUNCTIONS.friend.name}>
      <p className="max-w-[62ch] select-text">{FOR_A_FRIEND}</p>
      <Buttons>
        <Button onClick={copy}>Copy</Button>
        <span role="status" className="text-sm text-muted-foreground">
          {isCopied && 'Copied'}
        </span>
      </Buttons>
      <Note>Or let the camera of their phone read this code. It opens the download page.</Note>
      <QrCode text={DOWNLOAD_PAGE} className="max-w-48" />
    </SettingLine>
  )
}
