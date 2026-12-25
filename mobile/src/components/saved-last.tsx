import { dateText } from '@shared/ui/date-text'
import { useHistoryStore } from '@shared/ui/history-store'
import { useEffect } from 'react'
import { View } from 'react-native'
import { Button } from '../ui/button'
import { Lines } from '../ui/layout'
import { Alert, Text } from '../ui/text'
import { SavedPicture } from './saved-picture'

const SHOWN = 3

/** The newest videos that are still where they were saved. */
export function SavedLast() {
  const { items, problem, load, open } = useHistoryStore()
  useEffect(() => void load(), [load])
  const newest = items?.filter(({ isMissing }) => !isMissing).slice(0, SHOWN) ?? []
  if (newest.length === 0) return null
  return (
    <View style={{ marginTop: 28 }}>
      <Text isBold accessibilityRole="header">
        Saved last
      </Text>
      {problem && <Alert>{problem}</Alert>}
      <Lines>
        {newest.map(({ id, videoId, title, finishedAt }) => (
          <View
            key={id}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 }}
          >
            <SavedPicture videoId={videoId} />
            <View style={{ flex: 1 }}>
              <Text isBold numberOfLines={2}>
                {title}
              </Text>
              <Text size="small" tone="muted">
                {dateText(finishedAt)}
              </Text>
            </View>
            <Button
              variant="link"
              accessibilityLabel={`Open file: ${title}`}
              onPress={() => void open({ id, action: 'open' })}
            >
              Open
            </Button>
          </View>
        ))}
      </Lines>
    </View>
  )
}
