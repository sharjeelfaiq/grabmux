import { useTextMatches } from '@shared/ui/text/text-search'
import { Stack } from '../../ui/layout'
import { ROW_PICTURE, SavedPicture } from '../../ui/picture'
import { RowBox, RowButton, Rows } from '../../ui/rows/group'
import { PictureRow } from '../../ui/rows/picture-row'
import { Text } from '../../ui/text'
import { marked } from './marked'

type Match = ReturnType<typeof useTextMatches>[number]

/** The videos in which the words of the field are said. */
export const TextMatches = ({ matches }: { matches: Match[] }) => (
  <Stack gap={12}>
    {matches.map(({ item, note, places, more, showAll }) => (
      <Rows key={item.id}>
        <RowBox
          style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start' }}
        >
          <PictureRow
            beside={0}
            picture={<SavedPicture videoId={item.videoId} isSmall style={ROW_PICTURE} />}
          >
            <Text isBold numberOfLines={2}>
              {item.title}
            </Text>
            <Text size="small" tone="muted">
              {note}
            </Text>
          </PictureRow>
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
              {marked(parts)}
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
