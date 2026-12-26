import { LINK_FILE, useLinkFileStore } from '@shared/ui/link-file-store'
import { Row } from '@/components/rows'
import { Button } from '@/components/ui/button'

/** Long lists of links, from a file and into one. */
export function LinkFileRow() {
  const { isBusy, message, problem, open, save } = useLinkFileStore()
  return (
    <Row
      name={LINK_FILE.name}
      note={`${LINK_FILE.note} You can also drop such a file on this window.`}
      control={
        <>
          <Button disabled={isBusy} onClick={() => void open()}>
            {LINK_FILE.open}
          </Button>
          <Button disabled={isBusy} onClick={() => void save('queue')}>
            {LINK_FILE.saveQueue}
          </Button>
          <Button disabled={isBusy} onClick={() => void save('history')}>
            {LINK_FILE.saveHistory}
          </Button>
        </>
      }
    >
      {message && <p role="status">{message}</p>}
      {problem && (
        <p role="alert" className="text-destructive">
          {problem}
        </p>
      )}
    </Row>
  )
}
