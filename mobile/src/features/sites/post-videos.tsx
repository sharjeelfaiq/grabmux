import type { Post } from '@shared/api'
import { formatDuration } from '@shared/common/format-duration'
import { useVideoStore } from '@shared/ui/video/video-store'
import { View } from 'react-native'
import { Choice } from '../../ui/choice'
import { useRaised } from '../../ui/colours'
import { Lines } from '../../ui/layout'
import { SoftPicture } from '../../ui/soft-picture'
import { ROW_PICTURE } from '../../ui/picture'
import { LENGTH, PictureRow, TICK } from '../../ui/rows/picture-row'
import { Text } from '../../ui/text'

/** Every video of a post, to leave some of them out. */
export function PostVideos({ post }: { post: Post }) {
  const raised = useRaised()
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
          <PictureRow
            beside={TICK + LENGTH}
            picture={
              <View style={{ ...ROW_PICTURE, backgroundColor: raised }}>
                {thumbnailUrl && (
                  <SoftPicture source={{ uri: thumbnailUrl }} resizeMode="contain" />
                )}
              </View>
            }
            end={
              durationSeconds !== null && (
                <Text tone="muted">{formatDuration(durationSeconds)}</Text>
              )
            }
          >
            <Text numberOfLines={2}>
              {index + 1}. {title}
            </Text>
          </PictureRow>
        </Choice>
      ))}
    </Lines>
  )
}
