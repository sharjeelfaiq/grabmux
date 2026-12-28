import { useTextMatches } from '@shared/ui/text/text-search'
import type { ReactNode } from 'react'
import { Pressable, View } from 'react-native'
import { RADIUS, useColours } from '../../ui/colours'
import { Stack } from '../../ui/layout'
import { SavedPicture } from '../../ui/picture'
import { Text } from '../../ui/text'
import { Marked } from './marked'

type Match = ReturnType<typeof useTextMatches>[number]

/** The videos in which the words of the field are said. */
export const TextMatches = ({ matches }: { matches: Match[] }) => (
  <Stack gap={20}>
    {matches.map(({ item, note, places, more, showAll }) => (
      <View key={item.id} style={{ gap: 4 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <SavedPicture
            videoId={item.videoId}
            isSmall
            style={{ width: 96, borderRadius: RADIUS.medium }}
          />
          <View style={{ flex: 1 }}>
            <Text isBold numberOfLines={2}>
              {item.title}
            </Text>
            {note && (
              <Text size="small" tone="muted">
                {note}
              </Text>
            )}
          </View>
        </View>
        {places.map((place) => (
          <Place key={place.seconds} {...place} />
        ))}
        {more && (
          <Line label={`${more} in ${item.title}`} onPress={showAll}>
            <Text isBold size="small" style={{ textDecorationLine: 'underline' }}>
              {more}
            </Text>
          </Line>
        )}
      </View>
    ))}
  </Stack>
)

const Place = ({ time, label, parts, open }: Match['places'][number]) => (
  <Line label={label} onPress={open}>
    <Text isBold size="small" style={{ minWidth: 48, textDecorationLine: 'underline' }}>
      {time}
    </Text>
    <Text numberOfLines={4} style={{ flex: 1 }}>
      <Marked parts={parts} />
    </Text>
  </Line>
)

interface LineProps {
  label: string
  onPress: () => void
  children: ReactNode
}

function Line({ label, onPress, children }: LineProps) {
  const colours = useColours()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => ({
        ...{ flexDirection: 'row', alignItems: 'baseline', gap: 12 },
        ...{ minHeight: 48, paddingVertical: 12, marginHorizontal: -8, paddingHorizontal: 8 },
        borderRadius: RADIUS.medium,
        backgroundColor: pressed ? colours.muted : undefined,
      })}
    >
      {children}
    </Pressable>
  )
}
