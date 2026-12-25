import type { HistoryList } from '@shared/api'
import { qualityName } from '@shared/quality'
import { useAgainStore } from '@shared/ui/again-store'
import { useAppStore } from '@shared/ui/app-store'
import { byDay, timeText } from '@shared/ui/date-text'
import { useHistoryStore } from '@shared/ui/history-store'
import { useEffect, useState } from 'react'
import { AppState, View } from 'react-native'
import { share } from '../components/finished-download'
import { MoreActions } from '../components/more-actions'
import { PageLayout } from '../components/page-layout'
import { SavedPicture } from '../components/saved-picture'
import { savedFile } from '../platform/saving'
import { Button } from '../ui/button'
import { Dialog } from '../ui/dialog'
import { Card, Lines, Stack, Wrap } from '../ui/layout'
import { Alert, Status, Text } from '../ui/text'

export function HistoryPage() {
  const { items, problem, load, clear } = useHistoryStore()
  const openPage = useAppStore((state) => state.openPage)
  const [isAsking, setIsAsking] = useState(false)
  useEffect(() => {
    void load()
    // Files may have been moved while another app was in front.
    const change = AppState.addEventListener('change', (state) => {
      if (state === 'active') void load()
    })
    return () => change.remove()
  }, [load])

  return (
    <PageLayout
      title="History"
      footer={
        items &&
        items.length > 0 && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Text size="small" tone="muted" style={{ flex: 1 }}>
              This list stays on this phone. Clearing it does not delete any video.
            </Text>
            <Button onPress={() => setIsAsking(true)}>Clear history</Button>
          </View>
        )
      }
    >
      {problem && <Alert style={{ marginBottom: 16 }}>{problem}</Alert>}
      {items && items.length > 0 && (
        <Stack gap={20}>
          {byDay(items).map(({ day, items }) => (
            <Stack key={items[0]!.id} gap={8}>
              <Text isBold accessibilityRole="header">
                {day}
              </Text>
              <Card>
                <Lines>
                  {items.map((item) => (
                    <HistoryRow key={item.id} item={item} />
                  ))}
                </Lines>
              </Card>
            </Stack>
          ))}
        </Stack>
      )}
      {items?.length === 0 && (
        <Stack>
          <Text isBold size="large" accessibilityRole="header">
            No saved videos in the list
          </Text>
          <Text>
            Videos that Grabmux saves from now on are listed here. The list stays on this phone.
          </Text>
          <Button style={{ alignSelf: 'flex-start' }} onPress={() => openPage('download')}>
            Go to Download
          </Button>
        </Stack>
      )}
      <OpenAnother />
      {isAsking && (
        <Dialog title="Clear the history?" onClose={() => setIsAsking(false)}>
          <Text>
            The list becomes empty. Your videos stay in their folders and are not deleted.
          </Text>
          <Button variant="default" onPress={() => setIsAsking(false)}>
            Keep history
          </Button>
          <Button
            onPress={() => {
              setIsAsking(false)
              void clear()
            }}
          >
            Clear history
          </Button>
        </Dialog>
      )}
    </PageLayout>
  )
}

/** The page Download shows one video at a time. */
function OpenAnother() {
  const { asking, confirm, decline } = useAgainStore()
  if (!asking) return null
  return (
    <Dialog title="Open another video?" onClose={decline}>
      <Text>This is open on the Download page, and is not saved yet: {asking.other}</Text>
      <Button variant="default" onPress={decline}>
        Keep it open
      </Button>
      <Button onPress={confirm}>Open the other video</Button>
    </Dialog>
  )
}

function HistoryRow({ item }: { item: HistoryList[number] }) {
  const { open, remove } = useHistoryStore()
  const { open: downloadAgain, copyLink, copied } = useAgainStore()
  const { id, videoId, title, quality, file, finishedAt, isMissing } = item
  return (
    <View style={{ padding: 14, paddingBottom: 6, gap: 6 }}>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <SavedPicture videoId={videoId} />
        <View style={{ flex: 1 }}>
          <Text isBold numberOfLines={2}>
            {title}
          </Text>
          <Text tone="muted">
            {timeText(finishedAt)}, {qualityName(quality)}
          </Text>
        </View>
      </View>
      <Text size="small" tone="muted" numberOfLines={2}>
        {savedFile(file).name}
      </Text>
      {isMissing && <Text tone="error">Missing: the file was moved, renamed or deleted.</Text>}
      <Wrap gap={0} style={{ marginLeft: -8 }}>
        {!isMissing && (
          <Button
            variant="link"
            accessibilityLabel={`Open file: ${title}`}
            onPress={() => void open({ id, action: 'open' })}
          >
            Open
          </Button>
        )}
        <Button
          variant="link"
          accessibilityLabel={`Download again: ${title}`}
          onPress={() => downloadAgain(videoId)}
        >
          Download again
        </Button>
        <MoreActions title={title}>
          {!isMissing && (
            <>
              <Button
                variant="link"
                accessibilityLabel={`Share: ${title}`}
                onPress={() =>
                  void share(file).then((problem) => useHistoryStore.setState({ problem }))
                }
              >
                Share
              </Button>
              <Button
                variant="link"
                accessibilityLabel={`Show in folder: ${title}`}
                onPress={() => void open({ id, action: 'show' })}
              >
                Show in folder
              </Button>
            </>
          )}
          <Button
            variant="link"
            accessibilityLabel={`Copy link: ${title}`}
            onPress={() => void copyLink(item)}
          >
            Copy link
          </Button>
          <Button
            variant="link"
            accessibilityLabel={`Remove from list: ${title}`}
            onPress={() => void remove(id)}
          >
            Remove
          </Button>
        </MoreActions>
      </Wrap>
      {copied?.id === id && (
        <Status tone="muted" style={{ paddingBottom: 6 }}>
          {copied.note}
        </Status>
      )}
    </View>
  )
}
