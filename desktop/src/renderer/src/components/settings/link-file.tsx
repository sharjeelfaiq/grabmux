import { LINK_FILE, useLinkFileStore } from '@shared/ui/saved/link-file-store'
import { Buttons, Note, Problem, SettingLine } from '@/components/settings/line'
import { Button } from '@/components/ui/button'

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
      {problem && <Problem>{problem}</Problem>}
    </SettingLine>
  )
}
