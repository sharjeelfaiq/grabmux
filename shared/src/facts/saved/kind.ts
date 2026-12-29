import type { QualityChoice } from '@shared/facts/video/quality'

export const isPicture = (file: string): boolean => /\.(jpe?g|png|webp|gif)$/i.test(file)

/** What was saved. Its main file decides, because a post can have several. */
export function kindOf({
  quality,
  file,
}: {
  quality: QualityChoice
  file: string
}): 'video' | 'sound' | 'photo' | 'text' {
  if (quality.kind === 'files' && !/\.(jpe?g|png)$/i.test(file)) return 'text'
  if (isPicture(file)) return 'photo'
  return quality.kind === 'audio' ? 'sound' : 'video'
}
