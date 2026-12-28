import type { Settings } from '@shared/api'
import {
  KEEP_TEXTS,
  KEEP_TEXTS_NOTE,
  useKeptTextLine,
  watchKeptTexts,
} from '@shared/ui/text/kept-texts'
import { useEffect, type ReactNode } from 'react'
import { Button } from '../../ui/button'
import { Wrap } from '../../ui/layout'
import { SettingLine } from '../../ui/rows/line'
import { Row } from '../../ui/rows/row'
import { Switch } from '../../ui/switch'
import { Alert, Status } from '../../ui/text'

/** Whether what is said in saved videos is kept, and how much room it takes up. */
export function KeptTexts({ settings }: { settings: Settings }) {
  const { value, turn, left, older, adding, problem } = useKeptTextLine(settings)
  useEffect(watchKeptTexts, [])
  return (
    <SettingLine name="Text of saved videos" value={value}>
      <Row
        name={KEEP_TEXTS}
        note={KEEP_TEXTS_NOTE}
        control={
          <Switch
            label={KEEP_TEXTS}
            isOn={settings.keepTexts}
            onChange={(isOn) => void turn(isOn)}
          />
        }
      />
      {left && (
        <Offer text={left.text}>
          <Button onPress={left.delete}>Delete the texts</Button>
        </Offer>
      )}
      {adding && (
        <Offer text={adding.text}>
          <Button onPress={adding.stop}>Stop</Button>
        </Offer>
      )}
      {problem && <Alert>{problem}</Alert>}
      {older && (
        <Offer text={older.text}>
          <Button onPress={older.add}>{older.name}</Button>
        </Offer>
      )}
    </SettingLine>
  )
}

const Offer = ({ text, children }: { text: string; children: ReactNode }) => (
  <>
    <Status>{text}</Status>
    <Wrap>{children}</Wrap>
  </>
)
