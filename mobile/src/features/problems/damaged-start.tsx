import type { GoodCopy } from '@shared/backend/database/good-copies'
import { damagedTexts } from '@shared/ui/problems/damaged'
import { useState, type ComponentType } from 'react'
import { Button } from '../../ui/button'
import { AlonePage, Notice, Wrap } from '../../ui/layout'
import { Text } from '../../ui/text'

interface Props {
  copy: GoodCopy | undefined
  /** Begins with this copy or with empty lists, and answers with the app. */
  begin: (copy: GoodCopy | undefined) => ComponentType
}

/** Stands in for the whole app until the user has decided how it goes on. */
export function DamagedStart({ copy, begin }: Props) {
  const [App, setApp] = useState<ComponentType>()
  if (App) return <App />
  const texts = damagedTexts(copy)
  return (
    <AlonePage title={texts.title}>
      <Notice>
        <Text>{texts.message}</Text>
        {texts.copy && <Text>{texts.copy}</Text>}
      </Notice>
      <Wrap>
        {copy && (
          <Button variant="default" onPress={() => setApp(() => begin(copy))}>
            {texts.useCopy}
          </Button>
        )}
        <Button onPress={() => setApp(() => begin(undefined))}>{texts.startNew}</Button>
      </Wrap>
    </AlonePage>
  )
}
