import { qualityName, type QualityChoice } from '@shared/quality'
import { timeText } from '@shared/ui/date-text'
import { View } from 'react-native'
import { Text } from '../ui/text'
import { SavedPicture } from './saved-picture'

interface VideoLineProps {
  item: { videoId: string; title: string; quality: QualityChoice }
  time: number
}

/** The picture, the title and the choice of one video in the history. */
export function VideoLine({ item: { videoId, title, quality }, time }: VideoLineProps) {
  return (
    <View style={{ flexDirection: 'row', gap: 12 }}>
      <SavedPicture videoId={videoId} />
      <View style={{ flex: 1 }}>
        <Text isBold numberOfLines={2}>
          {title}
        </Text>
        <Text tone="muted">
          {timeText(time)}, {qualityName(quality)}
        </Text>
      </View>
    </View>
  )
}
