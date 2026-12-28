import { useHistoryStore } from '@shared/ui/saved/history-store'
import { useEffect, useState } from 'react'
import { Pressable, useWindowDimensions, View } from 'react-native'
import engine, { type StatusFile } from '../../../modules/grabmux-engine'
import { Spot, useDragChoice } from '../saved/drag-choice'
import { openStatus, statusName } from './open-status'
import { isVideo, savedStatus, useStatusStore, wantedStatuses } from './status-store'
import { Button } from '../../ui/button'
import { PictureMark } from '../../ui/choice'
import { useColours } from '../../ui/colours'
import { Stack } from '../../ui/layout'
import { moveNext } from '../../ui/motion'
import { SoftPicture } from '../../ui/soft-picture'
import { FILL, Frame, Tag } from '../../ui/picture'

/** Only a thin line stands between the pictures. */
const GAP = 3

/** Each photo and video, with the newest first. A tap opens it, and its circle or holding it chooses it. */
export function StatusTiles() {
  const status = useStatusStore()
  const { found, count, ticked, tick, showMore } = status
  const saved = useHistoryStore((state) => state.items)
  const more = () => {
    moveNext()
    showMore()
  }
  const columns = Math.max(3, Math.floor(useWindowDimensions().width / 150))
  const wanted = wantedStatuses(status)
  const { list, spots, hold, touches } = useDragChoice({
    keys: wanted.slice(0, count).map(({ uri }) => uri),
    chosen: () => new Set(useStatusStore.getState().ticked),
    choose: status.setTicks,
  })
  if (found?.state !== 'found') return null
  return (
    <Stack>
      <View
        ref={list}
        collapsable={false}
        {...touches}
        accessibilityLabel="Statuses"
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          marginHorizontal: -GAP / 2,
          rowGap: GAP,
        }}
      >
        {wanted.slice(0, count).map((status) => (
          <Spot
            key={status.uri}
            id={status.uri}
            spots={spots}
            style={{ width: `${100 / columns}%`, paddingHorizontal: GAP / 2 }}
          >
            <StatusTile
              status={status}
              isTicked={ticked.includes(status.uri)}
              isSaved={savedStatus(saved, status.name) !== undefined}
              // Once one is chosen, the whole picture chooses.
              onPress={() => (ticked.length > 0 ? tick(status.uri) : openStatus(status))}
              onChoose={() => tick(status.uri)}
              onHold={() => hold(status.uri)}
            />
          </Spot>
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
  onChoose: () => void
  onHold: () => void
}

function StatusTile(props: StatusTileProps) {
  const { status, isTicked, isSaved, onPress, onChoose, onHold } = props
  const colours = useColours()
  const picture = useStatusPicture(status.uri)
  const name = `${statusName(status)}${isSaved ? ', saved' : ''}`
  return (
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={name}
        accessibilityHint="Opens it on the whole screen"
        onPress={onPress}
        onLongPress={onHold}
        style={{ minHeight: 48 }}
      >
        <Frame hasPicture={picture !== null} style={{ aspectRatio: 3 / 4, borderRadius: 0 }}>
          {picture && <SoftPicture source={{ uri: picture }} resizeMode="cover" />}
          {isTicked && <View style={{ ...FILL, borderWidth: 4, borderColor: colours.primary }} />}
          {isSaved && <Tag style={{ top: 6, right: 6 }}>Saved</Tag>}
          {isVideo(status) && <Tag style={{ right: 6, bottom: 6 }}>Video</Tag>}
        </Frame>
      </Pressable>
      {/* Beside the picture and not in it, so that a screen reader finds both. */}
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: isTicked }}
        accessibilityLabel={`Choose: ${name}`}
        onPress={onChoose}
        style={{ position: 'absolute', top: 0, left: 0, width: 48, height: 48, padding: 8 }}
      >
        <PictureMark isChosen={isTicked} />
      </Pressable>
    </View>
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
