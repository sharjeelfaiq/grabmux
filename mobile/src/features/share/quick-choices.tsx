import type { Video } from '@shared/api'
import { choiceOf } from '@shared/facts/video/preset'
import { useAppStore } from '@shared/ui/app/app-store'
import { pictureTiles, soundTiles, type QualityTile } from '@shared/ui/video/quality-tiles'
import { useVideoStore } from '@shared/ui/video/video-store'
import { Pressable, ScrollView, View } from 'react-native'
import { RADIUS, useColours } from '../../ui/colours'
import { SHEET_PADDING } from '../../ui/sheet'
import { Text } from '../../ui/text'

/** The usual quality comes first, then the best one and the sound. The others follow. */
function useTiles(video: Video): QualityTile[] {
  const { quality } = useVideoStore()
  const settings = useAppStore((state) => state.settings)
  const usual = settings ? choiceOf(settings).quality : null
  const pictures = pictureTiles(video, quality)
  const sounds = soundTiles(video, quality)
  const sound = sounds.find(({ isChosen }) => isChosen) ?? sounds[0]
  const isUsual = ({ choice }: QualityTile) =>
    choice.kind === usual?.kind &&
    (choice.kind !== 'resolution' ||
      (usual.kind === 'resolution' && choice.resolution === usual.resolution))
  const rank = (tile: QualityTile) => (isUsual(tile) ? 0 : tile.choice.kind === 'best' ? 1 : 3)
  return [
    ...pictures.map((tile) => ({ tile, rank: rank(tile) })),
    ...(sound ? [{ tile: { ...sound, name: 'Sound', facts: sound.name }, rank: 2 }] : []),
  ]
    .sort((a, b) => a.rank - b.rank)
    .map(({ tile }) => tile)
}

/** One press changes what is saved. */
export function QuickChoices({ video }: { video: Video }) {
  const tiles = useTiles(video)
  const choose = useVideoStore((state) => state.chooseQuality)
  const colours = useColours()
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      accessibilityRole="radiogroup"
      accessibilityLabel="Quality"
      style={{ marginHorizontal: -SHEET_PADDING, flexGrow: 0 }}
      contentContainerStyle={{ gap: 8, paddingHorizontal: SHEET_PADDING }}
    >
      {tiles.map(({ key, name, facts, size, choice, isChosen }) => (
        <Pressable
          key={key}
          accessibilityRole="radio"
          accessibilityState={{ checked: isChosen }}
          accessibilityLabel={[name, facts, size].filter(Boolean).join(', ')}
          onPress={() => choose(choice)}
        >
          {({ pressed }) => (
            <View
              style={{
                minWidth: 104,
                paddingHorizontal: 12,
                paddingVertical: 10,
                borderWidth: 2,
                borderRadius: RADIUS.medium,
                borderColor: isChosen ? colours.mark : colours.border,
                backgroundColor: pressed || isChosen ? colours.muted : undefined,
              }}
            >
              <Text isBold numberOfLines={1}>
                {name}
              </Text>
              <Text size="small" tone="muted" numberOfLines={1}>
                {facts || ' '}
              </Text>
              <Text size="small" numberOfLines={1}>
                {size}
              </Text>
            </View>
          )}
        </Pressable>
      ))}
    </ScrollView>
  )
}
