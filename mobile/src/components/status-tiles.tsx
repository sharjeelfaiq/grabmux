import { statusId } from '@shared/status'
import { dateInSentence } from '@shared/ui/date-text'
import { useHistoryStore } from '@shared/ui/history-store'
import { useEffect, useState } from 'react'
import { Pressable, useWindowDimensions, View } from 'react-native'
import engine, { type StatusFile } from '../../modules/grabmux-engine'
import { useStatusStore } from '../store/status-store'
import { Button } from '../ui/button'
import { Mark } from '../ui/choice'
import { RADIUS, useColours } from '../ui/colours'
import { Stack } from '../ui/layout'
import { moveNext } from '../ui/motion'
import { SoftPicture } from '../ui/soft-picture'
import { Frame, Tag } from './picture'

const STEP = 30
const GAP = 10
const EDGE = 3

/** One tick for each photo and video, with the newest first. */
export function StatusTiles() {
  const { found, ticked, tick } = useStatusStore()
  const saved = useHistoryStore((state) => state.items)
  const [count, setCount] = useState(STEP)
  const more = () => {
    moveNext()
    setCount(count + STEP)
  }
  const columns = Math.max(2, Math.floor(useWindowDimensions().width / 130))
  if (found?.state !== 'found') return null
  const isSaved = (name: string) =>
    saved?.some(({ videoId }) => videoId === statusId(name)) ?? false
  return (
    <Stack>
      <View
        accessibilityLabel="Statuses"
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          marginHorizontal: -GAP / 2 - EDGE,
          rowGap: GAP,
        }}
      >
        {found.items.slice(0, count).map((status) => (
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
      {found.items.length > count && <Button onPress={more}>Show more</Button>}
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
  const kind = status.type.startsWith('video/') ? 'Video' : 'Photo'
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: isTicked }}
      accessibilityLabel={`${kind}, ${dateInSentence(status.changedAt)}${isSaved ? ', saved' : ''}`}
      onPress={onPress}
      style={{
        borderRadius: RADIUS.large,
        borderWidth: EDGE,
        borderColor: isTicked ? colours.primary : 'transparent',
      }}
    >
      <Frame hasPicture={picture !== null} style={{ aspectRatio: 3 / 4 }}>
        {picture && <SoftPicture source={{ uri: picture }} resizeMode="cover" />}
        <View
          style={{
            position: 'absolute',
            top: 6,
            left: 6,
            borderRadius: RADIUS.small,
            backgroundColor: colours.background,
          }}
        >
          <Mark isChosen={isTicked} isRound={false} />
        </View>
        {isSaved && <Tag style={{ top: 6, right: 6 }}>Saved</Tag>}
        <Tag style={{ right: 6, bottom: 6 }}>{kind}</Tag>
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
