import { LINK_FILE, useLinkFileStore } from '@shared/ui/saved/link-file-store'
import { Buttons, Note, SettingLine } from '../../ui/rows/line'
import { Alert } from '../../ui/notice'
import { Button } from '@/ui/button'

/** Long lists of links, from a file and into one. */
export function LinkFileLine() {
  const { isBusy, message, problem, open, save } = useLinkFileStore()
  return (
    <SettingLine name={LINK_FILE.name}>
      <Note>{`${LINK_FILE.note} You can also drop such a file on this window.`}</Note>
      <Buttons>
        <Button disabled={isBusy} onClick={() => void open()}>
          {LINK_FILE.open}
        </Button>
        <Button disabled={isBusy} onClick={() => void save('queue')}>
          {LINK_FILE.saveQueue}
        </Button>
        <Button disabled={isBusy} onClick={() => void save('history')}>
          {LINK_FILE.saveHistory}
        </Button>
      </Buttons>
      {message && <p role="status">{message}</p>}
      {problem && <Alert>{problem}</Alert>}
    </SettingLine>
  )
}
