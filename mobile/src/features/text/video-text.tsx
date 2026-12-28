import { useVideoText, useVideoTextStore } from '@shared/ui/text/video-text-store'
import type { ReactNode } from 'react'
import { FlatList, Pressable, useWindowDimensions, View } from 'react-native'
import { Button } from '../../ui/button'
import { Stack, Wrap } from '../../ui/layout'
import { WaitingLine } from '../../ui/progress'
import { Select } from '../../ui/select'
import { Sheet, SHEET_PADDING, SheetTitle } from '../../ui/sheet'
import { Alert, Status, Text } from '../../ui/text'
import { TextField } from '../../ui/text-field'
import { closePanel } from '../video/panel-parts'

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
  const { title, problem, languages, about, found, jump } = text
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
        <>
          <WaitingLine />
          <Status tone="muted">Loading the text</Status>
        </>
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
          accessibilityLabel="Search the text"
          placeholder="Search the text"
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
          contentContainerStyle={{ padding: SHEET_PADDING, paddingTop: 12 }}
          keyExtractor={({ seconds }) => `${seconds}`}
          initialNumToRender={10}
          ListHeaderComponent={head}
          renderItem={({ item: { seconds, time, parts } }) => (
            <Paragraph time={time} onTime={jump && (() => jump(seconds))}>
              {parts.map((part, index) => (
                <Text key={index} isBold={index % 2 === 1}>
                  {part}
                </Text>
              ))}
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
  const { fontScale } = useWindowDimensions()
  const style = { width: 64 * fontScale, paddingVertical: 13 }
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
    <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
      {onTime ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Watch from ${time}`}
          onPress={onTime}
          style={{ ...style, minHeight: 48 }}
        >
          {times}
        </Pressable>
      ) : (
        <View style={style}>{times}</View>
      )}
      <Text selectable style={{ flex: 1, paddingVertical: 10, lineHeight: 25 }}>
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
