import { useEffect, type ReactNode } from 'react'
import type { Settings } from '@shared/api'
import {
  KEEP_TEXTS,
  KEEP_TEXTS_NOTE,
  useKeptTextLine,
  watchKeptTexts,
} from '@shared/ui/text/kept-texts'
import { Button } from '@/ui/button'
import { Buttons, SettingLine, SwitchRow } from '../../ui/rows/line'
import { Alert } from '../../ui/notice'

/** Whether what is said in saved videos is kept, and how much room it takes up. */
export function KeptTexts({ settings }: { settings: Settings }) {
  const { value, turn, left, older, adding, problem } = useKeptTextLine(settings)
  useEffect(watchKeptTexts, [])
  return (
    <SettingLine name="Text of saved videos" value={value}>
      <SwitchRow
        name={KEEP_TEXTS}
        note={KEEP_TEXTS_NOTE}
        isOn={settings.keepTexts}
        onChange={turn}
      />
      {left && (
        <Offer text={left.text}>
          <Button onClick={left.delete}>Delete the texts</Button>
        </Offer>
      )}
      {adding && (
        <Offer text={adding.text}>
          <Button onClick={adding.stop}>Stop</Button>
        </Offer>
      )}
      {problem && <Alert>{problem}</Alert>}
      {older && (
        <Offer text={older.text}>
          <Button onClick={older.add}>{older.name}</Button>
        </Offer>
      )}
    </SettingLine>
  )
}

const Offer = ({ text, children }: { text: string; children: ReactNode }) => (
  <>
    <p role="status" className="max-w-[62ch] tabular-nums">
      {text}
    </p>
    <Buttons>{children}</Buttons>
  </>
)
