import type { FailedList, HistoryList } from '@shared/api'
import { formatDuration } from '@shared/format-duration'
import { qualityName } from '@shared/quality'
import { isStatus } from '@shared/status'
import { linkTo } from '@shared/video-link'
import { useCopyStore } from '@shared/ui/copy-store'
import { dateText, dayText } from '@shared/ui/date-text'
import { MISSING_FILE, savedFacts, useCopied, useFailedRow } from '@shared/ui/history-list'
import { useHistoryStore } from '@shared/ui/history-store'
import { useVideoStore } from '@shared/ui/video-store'
import type { ReactNode } from 'react'
import { Pressable, View } from 'react-native'
import { savedFile } from '../platform/saving'
import { Button } from '../ui/button'
import { RADIUS } from '../ui/colours'
import { MenuButton, MoreMenu } from '../ui/more-menu'
import { Status, Text } from '../ui/text'
import { LogButtons } from './failure-message'
import { SavedFiles } from './saved-files'
import { SavedPicture, Tag } from './picture'
import { share } from './share'

/** A saved video. Its picture opens the file. */
export function SavedTile({ item }: { item: HistoryList[number] }) {
  const { open, remove, askToDelete } = useHistoryStore()
  const copyLink = useCopyStore((state) => state.copyLink)
  const note = useCopied(item)
  const { id, videoId, title, file, finishedAt, durationSeconds, bytes } = item
  const isMissing = bytes === null
  const entry = (name: string, onPress: () => void) => (
    <MenuButton accessibilityLabel={`${name}: ${title}`} onPress={onPress}>
      {name}
    </MenuButton>
  )
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Open file: ${title}`}
        accessibilityState={{ disabled: isMissing }}
        disabled={isMissing}
        onPress={() => void open(item, 'open')}
        style={{ minHeight: 48, borderRadius: RADIUS.large }}
      >
        <SavedPicture videoId={videoId} isPale={isMissing}>
          {durationSeconds !== null && (
            <Tag style={{ right: 6, bottom: 6 }}>{formatDuration(durationSeconds)}</Tag>
          )}
        </SavedPicture>
      </Pressable>
      <About
        title={title}
        facts={savedFacts(item)}
        time={finishedAt}
        menu={
          <MoreMenu title={title}>
            {!isMissing && (
              <>
                {!item.files &&
                  entry(
                    'Share',
                    () => void share(file).then((problem) => useHistoryStore.setState({ problem })),
                  )}
                {entry('Show in folder', () => void open(item, 'show'))}
              </>
            )}
            {!isStatus(videoId) && (
              <>
                {entry('Download again', () =>
                  useVideoStore.getState().changeLink(linkTo(videoId), true),
                )}
                {entry('Copy link', () => void copyLink(item))}
              </>
            )}
            {entry('Remove from list', () => void remove(id))}
            {!isMissing && entry('Delete file', () => askToDelete(item))}
            <Text size="small" tone="muted">
              {dateText(finishedAt)}. {savedFile(file).name}
            </Text>
          </MoreMenu>
        }
      >
        {isMissing && (
          <Text size="small" tone="error">
            {MISSING_FILE}
          </Text>
        )}
        {item.files && <SavedFiles item={{ ...item, files: item.files }} />}
        {note && <Copied>{note}</Copied>}
      </About>
    </>
  )
}

/** A download that failed for good, with its reason. */
export function FailedTile({ item }: { item: FailedList[number] }) {
  const { reason, message, retry, copyLink, remove } = useFailedRow(item)
  const note = useCopied(item)
  const { title, log } = item
  return (
    <>
      <SavedPicture videoId={item.videoId} isPale />
      <About
        title={title}
        facts={qualityName(item.quality)}
        time={item.failedAt}
        menu={
          <MoreMenu title={title}>
            <Text>{message}</Text>
            <Text size="small" tone="muted">
              {dateText(item.failedAt)}
            </Text>
            <MenuButton accessibilityLabel={`Copy link: ${title}`} onPress={copyLink}>
              Copy link
            </MenuButton>
            <MenuButton accessibilityLabel={`Remove from list: ${title}`} onPress={remove}>
              Remove from list
            </MenuButton>
            {log && <LogButtons log={log} title={title} />}
          </MoreMenu>
        }
      >
        <Text size="small" tone="error">
          {reason}
        </Text>
        <Button
          isSmall
          style={{ alignSelf: 'flex-start' }}
          accessibilityLabel={`Try again: ${title}`}
          onPress={retry}
        >
          Try again
        </Button>
        {note && <Copied>{note}</Copied>}
      </About>
    </>
  )
}

interface AboutProps {
  title: string
  facts: string
  time: number
  menu: ReactNode
  children: ReactNode
}

const About = ({ title, facts, time, menu, children }: AboutProps) => (
  <View style={{ paddingTop: 8 }}>
    <Text isBold numberOfLines={2} style={{ fontSize: 15, lineHeight: 20 }}>
      {title}
    </Text>
    <Text size="small" tone="muted">
      {facts}
    </Text>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <Text size="small" tone="muted" style={{ flex: 1 }}>
        {dayText(time)}
      </Text>
      {menu}
    </View>
    {children}
  </View>
)

const Copied = ({ children }: { children: ReactNode }) => (
  <Status size="small" tone="muted">
    {children}
  </Status>
)
