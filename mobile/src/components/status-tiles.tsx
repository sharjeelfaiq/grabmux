import { statusId } from '@shared/status'
import { dateInSentence } from '@shared/ui/date-text'
import { useHistoryStore } from '@shared/ui/history-store'
import { useEffect, useState } from 'react'
import { Pressable, useWindowDimensions, View } from 'react-native'
import engine, { type StatusFile } from '../../modules/grabmux-engine'
import { isVideo, useStatusStore, wantedStatuses } from '../store/status-store'
import { Button } from '../ui/button'
import { PictureMark } from '../ui/choice'
import { useColours } from '../ui/colours'
import { Stack } from '../ui/layout'
import { moveNext } from '../ui/motion'
import { SoftPicture } from '../ui/soft-picture'
import { FILL, Frame, Tag } from './picture'

/** Only a thin line stands between the pictures. */
const GAP = 3

/** One tick for each photo and video, with the newest first. */
export function StatusTiles() {
  const status = useStatusStore()
  const { found, count, ticked, tick, showMore } = status
  const saved = useHistoryStore((state) => state.items)
  const more = () => {
    moveNext()
    showMore()
  }
  const columns = Math.max(3, Math.floor(useWindowDimensions().width / 150))
  if (found?.state !== 'found') return null
  const wanted = wantedStatuses(status)
  const isSaved = (name: string) =>
    saved?.some(({ videoId }) => videoId === statusId(name)) ?? false
  return (
    <Stack>
      <View
        accessibilityLabel="Statuses"
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          marginHorizontal: -GAP / 2,
          rowGap: GAP,
        }}
      >
        {wanted.slice(0, count).map((status) => (
          <View key={status.uri} style={{ width: `${100 / columns}%`, paddingHorizontal: GAP / 2 }}>
            <StatusTile
              status={status}
              isTicked={ticked.includes(status.uri)}
              isSaved={isSaved(status.name)}
              onPress={() => tick(status.uri)}
            />
          </View>
        ))}
      </View>
      {wanted.length > count && (
        <Button variant="plain" onPress={more}>
          Show more
        </Button>
      )}
    </Stack>
  )
}

interface StatusTileProps {
  status: StatusFile
  isTicked: boolean
  isSaved: boolean
  onPress: () => void
}

function StatusTile({ status, isTicked, isSaved, onPress }: StatusTileProps) {
  const colours = useColours()
  const picture = useStatusPicture(status.uri)
  const kind = isVideo(status) ? 'Video' : 'Photo'
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: isTicked }}
      accessibilityLabel={`${kind}, ${dateInSentence(status.changedAt)}${isSaved ? ', saved' : ''}`}
      onPress={onPress}
      style={{ minHeight: 48 }}
    >
      <Frame hasPicture={picture !== null} style={{ aspectRatio: 3 / 4, borderRadius: 0 }}>
        {picture && <SoftPicture source={{ uri: picture }} resizeMode="cover" />}
        {isTicked && <View style={{ ...FILL, borderWidth: 4, borderColor: colours.primary }} />}
        <View style={{ position: 'absolute', top: 8, left: 8 }}>
          <PictureMark isChosen={isTicked} />
        </View>
        {isSaved && <Tag style={{ top: 6, right: 6 }}>Saved</Tag>}
        {kind === 'Video' && <Tag style={{ right: 6, bottom: 6 }}>{kind}</Tag>}
      </Frame>
    </Pressable>
  )
}

function useStatusPicture(uri: string): string | null {
  const [picture, setPicture] = useState<string | null>(null)
  useEffect(() => {
    let isShown = true
    void engine
      .statusPicture(uri)
      .catch(() => null)
      .then((jpeg) => isShown && setPicture(jpeg && `data:image/jpeg;base64,${jpeg}`))
    return () => void (isShown = false)
  }, [uri])
  return picture
}
