import { LINK_FILE, useLinkFileStore } from '@shared/ui/link-file-store'
import { Button } from '../../ui/button'
import { Wrap } from '../../ui/layout'
import { Alert, Status } from '../../ui/text'
import { Row } from '../rows'

/** Long lists of links, from a file and into one. */
export function LinkFileRow() {
  const { isBusy, message, problem, open, save } = useLinkFileStore()
  return (
    <Row
      name={LINK_FILE.name}
      note={`${LINK_FILE.note} You can also share such a file to Grabmux from another app.`}
    >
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
    </Row>
  )
}
