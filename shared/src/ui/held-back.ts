import type { Video } from '@shared/api'

/** For a video that YouTube offers only in a low quality. */
export const heldBackText = (heldBack: NonNullable<Video['heldBack']>): string =>
  heldBack === 'signed-in'
    ? 'YouTube offers only a low quality with your sign-in, and may be holding back better ones. You can read this video once without the sign-in. It stays saved.'
    : 'YouTube offers only a low quality at the moment, and may be holding back better ones. Later it may offer more.'

export const READ_WITHOUT_SIGN_IN = 'Read without the sign-in'

/** For a video that was saved from the queue. */
export const SAVED_LOW = 'YouTube offered only a low quality and may be holding back a better one.'
