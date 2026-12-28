import { useTextMatches } from '@shared/ui/text/text-search'
import { RADIUS } from '../../ui/colours'
import { Stack } from '../../ui/layout'
import { SavedPicture } from '../../ui/picture'
import { RowBox, RowButton, Rows, RowWords } from '../../ui/rows/group'
import { Text } from '../../ui/text'
import { Marked } from './marked'

type Match = ReturnType<typeof useTextMatches>[number]

/** The videos in which the words of the field are said. */
export const TextMatches = ({ matches }: { matches: Match[] }) => (
  <Stack gap={12}>
    {matches.map(({ item, note, places, more, showAll }) => (
      <Rows key={item.id}>
        <RowBox
          style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start' }}
        >
          <SavedPicture
            videoId={item.videoId}
            isSmall
            style={{ width: 96, borderRadius: RADIUS.medium }}
          />
          <RowWords name={item.title} note={note} lines={2} />
        </RowBox>
        {places.map(({ seconds, time, label, parts, open }) => (
          <RowButton
            key={seconds}
            accessibilityRole="button"
            accessibilityLabel={label}
            onPress={open}
          >
            <Text isBold size="small" style={{ minWidth: 48, textDecorationLine: 'underline' }}>
              {time}
            </Text>
            <Text numberOfLines={4} style={{ flex: 1 }}>
              <Marked parts={parts} />
            </Text>
          </RowButton>
        ))}
        {more && (
          <RowButton
            accessibilityRole="button"
            accessibilityLabel={`${more} in ${item.title}`}
            onPress={showAll}
          >
            <Text isBold size="small" style={{ textDecorationLine: 'underline' }}>
              {more}
            </Text>
          </RowButton>
        )}
      </Rows>
    ))}
  </Stack>
)
