import { useHistoryStore } from '@shared/ui/saved/history-store'
import { useEffect, useState } from 'react'
import { View } from 'react-native'
import engine, { type StatusFile } from '../../../modules/grabmux-engine'
import { LongList } from '../saved/long-list'
import { openStatus, statusName } from './open-status'
import { isVideo, savedStatus, useStatusStore, wantedStatuses } from './status-store'
import { PictureMark } from '../../ui/choice'
import { useColours } from '../../ui/colours'
import { SoftPicture } from '../../ui/soft-picture'
import { FILL, Frame, Tag } from '../../ui/picture'
import { Pressable } from '../../ui/pressable'
import { useRoom } from '../../ui/room'

/** Only a thin line stands between the pictures. */
const GAP = 3

/** Each photo and video, with the newest first. A tap opens it, and its circle or holding it chooses it. */
export function StatusTiles() {
  const status = useStatusStore()
  const { found, ticked, tick } = status
  const saved = useHistoryStore((state) => state.items)
  const { width } = useRoom()
  const columns = Math.max(3, Math.floor(width / 150))
  const wanted = wantedStatuses(status)
  if (found?.state !== 'found') return null
  return (
    <LongList
      label="Statuses"
      items={wanted}
      keyOf={({ uri }) => uri}
      sortOf={() => 'status'}
      heightOf={() => ((width / columns - GAP) * 4) / 3}
      chosen={() => new Set(useStatusStore.getState().ticked)}
      choose={status.setTicks}
      {...{ columns, hasLead: false, gap: GAP, edge: -GAP / 2, between: GAP / 2 }}
      draw={(status, hold) => (
        <StatusTile
          status={status}
          isTicked={ticked.includes(status.uri)}
          isSaved={savedStatus(saved, status.name) !== undefined}
          // Once one is chosen, the whole picture chooses.
          onPress={() => (ticked.length > 0 ? tick(status.uri) : openStatus(status))}
          onChoose={() => tick(status.uri)}
          onHold={() => hold(status.uri)}
        />
      )}
    />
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
        ground="picture"
        radius={0}
        isInList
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
        ground="picture"
        radius={20}
        inset={{ x: 1, y: 1 }}
        isInList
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
