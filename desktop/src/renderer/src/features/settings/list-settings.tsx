import { useEffect } from 'react'
import { BackupLine } from './backup'
import { DevicesLine } from './devices'
import { Note, SettingLine } from '../../ui/rows/line'
import { Alert } from '../../ui/notice'
import { LinkFileLine } from './link-file'
import { WholeBackupLine } from './whole-backup'
import { Block } from '@/ui/rows/block'
import { Button } from '@/ui/button'
import { useMemory } from '@shared/ui/saved/saved-before'

/** What Grabmux knows, and what can be taken along. */
export const ListSettings = () => (
  <>
    <Block>
      <Memory />
      <LinkFileLine />
    </Block>
    <Block>
      <DevicesLine />
      <BackupLine />
      <WholeBackupLine />
    </Block>
  </>
)

function Memory() {
  const { count, note, isEmpty, forget, load, problem } = useMemory()
  useEffect(() => void load(), [load])
  return (
    <SettingLine name="Videos you saved before" value={count > 0 ? `${count}` : 'None'}>
      <Note>{note}</Note>
      {problem && <Alert>{problem}</Alert>}
      <Button disabled={isEmpty} onClick={() => void forget()}>
        Forget these videos
      </Button>
    </SettingLine>
  )
}
