import { useEffect } from 'react'
import { BackupLine } from './backup'
import { DevicesLine } from './devices'
import { Note, Problem, SettingLine } from '../../ui/line'
import { LinkFileLine } from './link-file'
import { Button } from '@/ui/button'
import { useMemory } from '@shared/ui/saved/saved-before'

/** What Grabmux knows, and what can be taken along. */
export const ListSettings = () => (
  <>
    <Memory />
    <LinkFileLine />
    <DevicesLine />
    <BackupLine />
  </>
)

function Memory() {
  const { count, note, isEmpty, forget, load, problem } = useMemory()
  useEffect(() => void load(), [load])
  return (
    <SettingLine name="Videos you saved before" value={count > 0 ? `${count}` : 'None'}>
      <Note>{note}</Note>
      {problem && <Problem>{problem}</Problem>}
      <Button disabled={isEmpty} onClick={() => void forget()}>
        Forget these videos
      </Button>
    </SettingLine>
  )
}
