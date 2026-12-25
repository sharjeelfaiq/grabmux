import type { Post } from '@shared/api'
import { formatDuration } from '@shared/format-duration'
import { useVideoStore } from '@shared/ui/video-store'
import { Image, View } from 'react-native'
import { Choice } from '../ui/choice'
import { RADIUS, useColours } from '../ui/colours'
import { Lines } from '../ui/layout'
import { Text } from '../ui/text'

/** Every video of a post, to leave some of them out. */
export function PostVideos({ post }: { post: Post }) {
  const colours = useColours()
  const { parts, choosePart } = useVideoStore()
  return (
    <Lines>
      {post.videos.map(({ id, title, durationSeconds, thumbnailUrl }, index) => (
        <Choice
          key={id}
          isMany
          isChosen={parts.includes(id)}
          onChoose={() => choosePart(id, !parts.includes(id))}
        >
          <View
            style={{
              width: 72,
              aspectRatio: 16 / 9,
              borderRadius: RADIUS.small,
              overflow: 'hidden',
              backgroundColor: colours.muted,
            }}
          >
            {thumbnailUrl && (
              <Image
                source={{ uri: thumbnailUrl }}
                resizeMode="contain"
                style={{ width: '100%', height: '100%' }}
              />
            )}
          </View>
          <Text style={{ flex: 1 }} numberOfLines={2}>
            {index + 1}. {title}
          </Text>
          {durationSeconds !== null && <Text tone="muted">{formatDuration(durationSeconds)}</Text>}
        </Choice>
      ))}
    </Lines>
  )
}
