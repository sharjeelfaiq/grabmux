import type { Video } from '@shared/api'
import { formatBytes } from '@shared/common/format-bytes'
import { qualityName } from '@shared/facts/video/quality'
import { countFiles } from '@shared/facts/parts/split'
import { subtitleTexts, type SubtitleResult } from '@shared/facts/text/subtitles'
import {
  titleOf,
  useDownloadStore,
  type FailedDownload,
  type FinishedDownload,
} from '@shared/ui/downloads/download-store'
import { keepVideo } from '@shared/ui/sign-in/bot-check'
import { SAVED_NOTES } from '@shared/ui/downloads/progress-text'
import { useVideoStore } from '@shared/ui/video/video-store'
import { wayToOpen } from '@shared/ui/listen/listen-view'
import { useHistoryStore } from '@shared/ui/saved/history-store'
import type { SavedVideo } from '@shared/ui/saved/history-view'
import { useState } from 'react'
import { View } from 'react-native'
import { savedFile } from '../../platform/saving'
import { Button } from '../../ui/button'
import { Notice, Stack, Wrap } from '../../ui/layout'
import { MenuButton, MenuGroup, MoreMenu } from '../../ui/above/more-menu'
import { Alert, Status, Text } from '../../ui/text'
import { FailureMessage } from '../problems/failure-message'
import { Frame, LargeImage, ROW_PICTURE, useLargePicture } from '../../ui/picture'
import { GOOGLE_DRIVE, share, toDrive, useHasDrive } from '../saved/share'
import { MENU, PictureRow } from '../../ui/rows/picture-row'
import { useTravelPlace } from './travelling-picture'

/** Whether there is something to say about it. */
export const useHasLast = (): boolean =>
  useDownloadStore(
    ({ download }) =>
      download.status === 'finished' ||
      download.status === 'failed' ||
      (download.status === 'idle' && !!download.note),
  )

/** How the download ended that the user started, until it is closed or the next one starts. */
export function LastDownload() {
  const { download, goBack, close } = useDownloadStore()
  if (download.status === 'finished') return <Finished download={download} />
  if (download.status === 'failed') return <Failed download={download} />
  if (download.status !== 'idle') return null
  return (
    <Notice
      action={
        <>
          {download.stopped && <Button onPress={goBack}>Show the video again</Button>}
          <Button onPress={close}>Close</Button>
        </>
      }
    >
      <Status>{download.note}</Status>
    </Notice>
  )
}

const CANNOT_OPEN = 'No app on this phone could open this file. Try Show in folder.'

/** It is among the saved videos by now, unless the list could not take it. Then the file itself can be opened. */
function OpenIt({ file, openFile }: { file: string; openFile: () => void }) {
  const item = useHistoryStore(({ items }) => items?.find((item) => item.file === file))
  return item?.bytes ? <OpenSaved item={item} /> : <Button onPress={openFile}>Open file</Button>
}
function OpenSaved({ item }: { item: SavedVideo }) {
  const { name, run } = wayToOpen(item)
  return <Button onPress={run}>{name}</Button>
}

function Finished({ download }: { download: FinishedDownload }) {
  const close = useDownloadStore((state) => state.close)
  const [problem, setProblem] = useState<string | null>(null)
  const hasDrive = useHasDrive()
  const { jobId, video, choice, file, bytes, files, subtitles, notes } = download
  const open = async (action: 'open' | 'show') =>
    setProblem(await grabmux.openDownload({ jobId, action }).catch(() => CANNOT_OPEN))
  const title = titleOf(download)
  return (
    <Stack gap={4} accessibilityLabel="Last download">
      <PictureRow
        beside={MENU}
        picture={<SavedNow video={video} />}
        end={
          <View style={{ marginRight: -12, marginLeft: -8 }}>
            <MoreMenu
              title={title}
              facts={
                <>
                  <Text size="small" tone="muted">
                    {[qualityName(choice.quality), files && countFiles(files), formatBytes(bytes)]
                      .filter(Boolean)
                      .join(', ')}
                  </Text>
                  <Text size="small" tone="muted">
                    {savedFile(file).name}
                  </Text>
                </>
              }
            >
              <MenuGroup name="Open and share">
                <MenuButton onPress={() => void open('open')}>Open in another app</MenuButton>
                <MenuButton onPress={() => void open('show')}>Show in folder</MenuButton>
              </MenuGroup>
            </MoreMenu>
          </View>
        }
      >
        <Text isBold numberOfLines={2} size="tile">
          {title}
        </Text>
        <Status size="small" tone="success">
          Saved and checked
        </Status>
      </PictureRow>
      {notes?.map((note) => (
        <Text key={note} size="small">
          {SAVED_NOTES[note]}
        </Text>
      ))}
      {subtitles && <Subtitles result={subtitles} />}
      <Wrap style={{ paddingTop: 4 }}>
        <OpenIt file={file} openFile={() => void open('open')} />
        {!files && <Button onPress={() => void share(file).then(setProblem)}>Share</Button>}
        {!files && hasDrive && (
          <Button onPress={() => void toDrive(file).then(setProblem)}>{GOOGLE_DRIVE}</Button>
        )}
        <Button variant="plain" accessibilityLabel="Close" onPress={close}>
          Hide
        </Button>
      </Wrap>
      {problem && <Alert>{problem}</Alert>}
    </Stack>
  )
}

function Subtitles({ result }: { result: SubtitleResult }) {
  const { saved, missing } = subtitleTexts(result)
  return (
    <>
      {saved && <Text size="small">{saved}</Text>}
      {missing && (
        <Text size="small" tone="error">
          {missing}
        </Text>
      )}
    </>
  )
}

function Failed({ download }: { download: FailedDownload }) {
  const { tryAgain, goBack, close, mergeAgain, deleteFiles } = useDownloadStore()
  const { changeLink, readAgain, updateAndRead } = useVideoStore()
  const { video, failure, canMergeAgain, canResume } = download
  return (
    <Stack accessibilityLabel="Last download">
      <PictureRow beside={0} picture={<SmallPicture video={video} />}>
        <Text isBold numberOfLines={2} size="tile">
          {titleOf(download)}
        </Text>
      </PictureRow>
      <FailureMessage
        failure={failure}
        onUpdate={() => {
          goBack()
          void updateAndRead(failure)
        }}
        onTryAgain={() => void tryAgain()}
        onReadAgain={() => {
          goBack()
          readAgain()
        }}
        onAnotherLink={() => {
          close()
          changeLink('', true)
        }}
        keep={() => keepVideo(video.id, download.choice)}
        onMergeAgain={canMergeAgain ? () => void mergeAgain() : undefined}
        onDeleteFiles={canMergeAgain ? () => void deleteFiles() : undefined}
      />
      {canResume && (
        <Text>The unfinished files are kept, so the download can go on from where it stopped.</Text>
      )}
      <Wrap style={{ marginLeft: -8 }}>
        <Button variant="plain" onPress={goBack}>
          Choose another quality
        </Button>
        <Button variant="plain" onPress={close}>
          Close
        </Button>
      </Wrap>
    </Stack>
  )
}

/** The large picture of the download lands here. A message about a problem stands still. */
function SavedNow({ video }: { video: Video }) {
  const picture = useLargePicture(video.id, video.thumbnailUrl)
  const { view, opacity } = useTravelPlace(video.id, 'last', picture.url)
  return (
    <View ref={view} collapsable={false} style={{ opacity }}>
      <SmallPicture video={video} />
    </View>
  )
}

function SmallPicture({ video }: { video: Video }) {
  const picture = useLargePicture(video.id, video.thumbnailUrl)
  return (
    <Frame hasPicture={picture.url !== null} style={ROW_PICTURE}>
      <LargeImage picture={picture} />
    </Frame>
  )
}
