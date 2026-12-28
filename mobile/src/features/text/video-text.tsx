import { useVideoText, useVideoTextStore } from '@shared/ui/text/video-text-store'
import type { ReactNode } from 'react'
import { FlatList, useWindowDimensions, View } from 'react-native'
import { Button } from '../../ui/button'
import { Stack, Wrap } from '../../ui/layout'
import { Pressable } from '../../ui/pressable'
import { Waiting } from '../../ui/progress/waiting'
import { Select } from '../../ui/select'
import { Sheet, SHEET_CONTENT, SheetTitle } from '../../ui/above/sheet'
import { lineRoom, useIsTight, wordsIn } from '../../ui/letters'
import { Alert, Status, Text } from '../../ui/text'
import { TextField } from '../../ui/text-field'
import { closePanel } from '../video/panel-parts'
import { marked } from './marked'

/** The text of a saved video, above the page or the player. */
export function SavedText() {
  const isOpen = useVideoTextStore(({ shown }) => shown?.item !== undefined)
  const close = useVideoTextStore((state) => state.close)
  return isOpen && <VideoText onClose={close} />
}

/** The text of a pasted link. Going back leads to the video. */
export function TextStep() {
  const close = useVideoTextStore((state) => state.close)
  return <VideoText onBack={close} onClose={closePanel} />
}

interface VideoTextProps {
  onBack?: () => void
  onClose: () => void
}

/** What is said in a video, with the times beside it. */
function VideoText({ onBack, onClose }: VideoTextProps) {
  const text = useVideoText()
  const { load, search, words } = useVideoTextStore()
  if (!text) return null
  const { title, problem, languages, about, found } = text
  const leave = { onClose, ...(onBack && { onBack }) }
  const head = (
    <Stack style={{ paddingBottom: 12 }}>
      <SheetTitle title={title} {...leave} />
      {languages.length > 1 && (
        <Select
          label="Language"
          options={languages}
          value={text.language}
          onChange={(language) => void load(language)}
        />
      )}
      {text.isLoading && (
        <Waiting>
          <Status tone="muted">Loading the text</Status>
        </Waiting>
      )}
      {problem && (
        <>
          <Alert tone="normal">{problem.message}</Alert>
          {problem.canRetry && (
            <Wrap>
              <Button onPress={() => void load()}>Try again</Button>
            </Wrap>
          )}
        </>
      )}
      {about && (
        <Text size="small" tone="muted">
          {about}
        </Text>
      )}
      {text.hasText && (
        <TextField
          label="Search the text"
          returnKeyType="search"
          maxLength={200}
          value={words}
          onChangeText={search}
        />
      )}
    </Stack>
  )
  return (
    <Sheet
      label="Text of the video"
      {...leave}
      footer={text.hasText && <TakeButtons {...text} canTake={found.length > 0} />}
      list={
        <FlatList
          data={found}
          accessibilityLabel="Text"
          keyboardShouldPersistTaps="handled"
          style={{ flexGrow: 0, flexShrink: 1 }}
          contentContainerStyle={SHEET_CONTENT}
          keyExtractor={({ seconds }) => `${seconds}`}
          initialNumToRender={10}
          ListHeaderComponent={head}
          renderItem={({ item: { time, parts, jump } }) => (
            <Paragraph time={time} onTime={jump}>
              {marked(parts)}
            </Paragraph>
          )}
        />
      }
    />
  )
}

interface ParagraphProps {
  time: string
  /** Plays the video from there. */
  onTime: (() => void) | null
  children: ReactNode
}

function Paragraph({ time, onTime, children }: ParagraphProps) {
  const width = 64 * useWindowDimensions().fontScale
  const isTight = useIsTight(40 + width)
  const style = isTight ? { paddingTop: 13 } : { width, paddingVertical: 13 }
  const times = (
    <Text
      size="small"
      tone={onTime ? 'normal' : 'muted'}
      isBold={onTime !== null}
      style={onTime && { textDecorationLine: 'underline' }}
    >
      {time}
    </Text>
  )
  return (
    <View style={!isTight && { flexDirection: 'row', alignItems: 'flex-start' }}>
      {onTime ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Watch from ${time}`}
          onPress={onTime}
          inset={{ x: -8, y: 4 }}
          isInList
          style={{ ...style, minHeight: 48 }}
        >
          {times}
        </Pressable>
      ) : (
        <View style={style}>{times}</View>
      )}
      <Text
        selectable
        style={{
          ...{ paddingVertical: 10, lineHeight: 25 * lineRoom(wordsIn(children)) },
          ...(!isTight && { flex: 1 }),
        }}
      >
        {children}
      </Text>
    </View>
  )
}

interface TakeButtonsProps {
  status: string | null
  copyLabel: string
  saveLabel: string
  canTake: boolean
}

function TakeButtons({ status, copyLabel, saveLabel, canTake }: TakeButtonsProps) {
  const { copy, save } = useVideoTextStore()
  return (
    <>
      {status && (
        <Status size="small" tone="muted">
          {status}
        </Status>
      )}
      <Wrap>
        <Button disabled={!canTake} onPress={() => void copy()}>
          {copyLabel}
        </Button>
        <Button disabled={!canTake} onPress={() => void save()}>
          {saveLabel}
        </Button>
      </Wrap>
    </>
  )
}
