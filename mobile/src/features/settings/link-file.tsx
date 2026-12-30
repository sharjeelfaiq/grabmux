import { LINK_FILE, useLinkFileStore } from '@shared/ui/saved/link-file-store'
import { Button } from '../../ui/button'
import { Wrap } from '../../ui/layout'
import { Alert, Status, Text } from '../../ui/text'
import { SettingLine } from '../../ui/rows/line'

/** Long lists of links, from a file and into one. */
export function LinkFileLine() {
  const { isBusy, message, problem, open, save } = useLinkFileStore()
  return (
    <SettingLine name={LINK_FILE.name}>
      <Text>{`${LINK_FILE.note} You can also share such a file to Grabmux from another app.`}</Text>
      <Wrap>
        <Button disabled={isBusy} onPress={() => void open()}>
          {LINK_FILE.open}
        </Button>
        <Button disabled={isBusy} onPress={() => void save('queue')}>
          {LINK_FILE.saveQueue}
        </Button>
        <Button disabled={isBusy} onPress={() => void save('history')}>
          {LINK_FILE.saveHistory}
        </Button>
      </Wrap>
      {message && <Status>{message}</Status>}
      {problem && <Alert>{problem}</Alert>}
    </SettingLine>
  )
}
