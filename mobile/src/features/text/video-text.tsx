import { piecesOf } from '@shared/facts/text/description'
import {
  useVideoText,
  useVideoTextStore,
  WHAT_IS_SAID,
  WORDS_BELOW,
} from '@shared/ui/text/video-text-store'
import type { ReactNode } from 'react'
import { FlatList, useWindowDimensions, View } from 'react-native'
import { Button } from '../../ui/button'
import { Stack, Wrap } from '../../ui/layout'
import { Pressable, TextLink } from '../../ui/pressable'
import { Waiting } from '../../ui/progress/waiting'
import { Select } from '../../ui/select'
import { Sheet, SHEET_CONTENT, SheetTitle } from '../../ui/above/sheet'
import { isRightToLeft, lineRoom, useIsTight, wordsIn } from '../../ui/letters'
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

/** The words below a video, and what is said in it with the times beside it. */
function VideoText({ onBack, onClose }: VideoTextProps) {
  const text = useVideoText()
  const { load, search, words } = useVideoTextStore()
  if (!text) return null
  const { title, problem, languages, about, found, below } = text
  const leave = { onClose, ...(onBack && { onBack }) }
  const field = text.hasText && (
    <TextField
      label="Search the text"
      returnKeyType="search"
      maxLength={200}
      value={words}
      onChangeText={search}
    />
  )
  const head = (
    <Stack style={{ paddingBottom: 12 }}>
      <SheetTitle title={title} {...leave} />
      {text.hasBelow && (
        <>
          {field}
          {below && <Below text={below} words={words} />}
          {text.isSaid && <PartName>{WHAT_IS_SAID}</PartName>}
        </>
      )}
      {text.isSaid && (
        <>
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
        </>
      )}
      {!text.hasBelow && field}
    </Stack>
  )
  return (
    <Sheet
      label="Text of the video"
      {...leave}
      footer={text.hasText && <TakeButtons {...text} />}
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

const PartName = ({ children }: { children: string }) => (
  <Text isBold size="small" tone="muted" accessibilityRole="header">
    {children}
  </Text>
)

/** Lines after each other that begin on the same side, because a text of Android has only one. */
function blocksOf(text: string): string[] {
  const blocks: { lines: string[]; isRight: boolean }[] = []
  for (const line of text.split('\n')) {
    const isRight = isRightToLeft(line)
    const last = blocks.at(-1)
    // An empty line or a number belongs to the ones before it.
    if (last && (last.isRight === isRight || !/\p{L}/u.test(line))) last.lines.push(line)
    else blocks.push({ lines: [line], isRight })
  }
  return blocks.map(({ lines }) => lines.join('\n'))
}

/** As few texts as possible, because only one at a time can be selected. A press on a link asks first. */
function Below({ text, words }: { text: string; words: string }) {
  const openLink = useVideoTextStore((state) => state.openLink)
  return (
    <Stack gap={6}>
      <PartName>{WORDS_BELOW}</PartName>
      {blocksOf(text).map((block, index) => (
        <Text key={index} selectable style={{ lineHeight: 25 * lineRoom(block) }}>
          {piecesOf(block, words).map(({ parts, link }, index) =>
            link ? (
              <TextLink key={index} onPress={() => void openLink(link)}>
                {marked(parts)}
              </TextLink>
            ) : (
              <Text key={index}>{marked(parts)}</Text>
            ),
          )}
        </Text>
      ))}
    </Stack>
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
