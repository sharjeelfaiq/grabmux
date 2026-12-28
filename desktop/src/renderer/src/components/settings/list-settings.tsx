import { useEffect } from 'react'
import { BackupLine } from '@/components/settings/backup'
import { DevicesLine } from '@/components/settings/devices'
import { Note, Problem, SettingLine } from '@/components/settings/line'
import { LinkFileLine } from '@/components/settings/link-file'
import { Button } from '@/components/ui/button'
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
