import type { Post } from '@shared/api'
import { formatDuration } from '@shared/format-duration'
import { postTitle } from '@shared/ui/post'
import { useVideoStore } from '@shared/ui/video-store'
import { Image, View } from 'react-native'
import { Choice } from '../ui/choice'
import { useColours } from '../ui/colours'
import { Card, Lines, Stack } from '../ui/layout'
import { Text } from '../ui/text'

/** Every video of a post, to leave some of them out. */
export function PostVideos({ post }: { post: Post }) {
  const colours = useColours()
  const { parts, choosePart } = useVideoStore()
  return (
    <Stack gap={8}>
      <Text isBold size="large" accessibilityRole="header">
        {postTitle(post)}
      </Text>
      <Card>
        <Lines>
          {post.videos.map(({ id, title, durationSeconds, thumbnailUrl }, index) => (
            <View key={id} style={{ paddingHorizontal: 14 }}>
              <Choice
                isMany
                isChosen={parts.includes(id)}
                onChoose={() => choosePart(id, !parts.includes(id))}
              >
                <View
                  style={{
                    width: 72,
                    aspectRatio: 16 / 9,
                    borderRadius: 3,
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
                {durationSeconds !== null && (
                  <Text tone="muted">{formatDuration(durationSeconds)}</Text>
                )}
              </Choice>
            </View>
          ))}
        </Lines>
      </Card>
    </Stack>
  )
}
