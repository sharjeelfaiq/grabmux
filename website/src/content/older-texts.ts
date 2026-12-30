import type { FailureKind } from '@app/facts/problems/failures'

/**
 * What the published versions before NEW_TEXTS_SINCE in releases.ts say in place of the texts of GM-347. Delete this
 * file when a version with the new texts is published.
 */
export const OLDER_TEXTS: Partial<Record<FailureKind, { title?: string; message: string }>> = {
  'home-address': {
    message:
      'The page wanted to send Grabmux to a home network or to this device. It opens only public addresses, so that no page can reach the devices at your home.',
  },
  'not-public': {
    title: 'YouTube does not say that everyone can see this video',
    message:
      'With your sign-in, Grabmux could see it. It saves public videos only, so it left this one out.',
  },
  withheld: {
    message:
      'It did not say why. The video may have been removed, or it may be an episode of a short drama. Grabmux cannot save every one of those.',
  },
  live: {
    message:
      'Grabmux records running streams of YouTube, Twitch, Kick, TikTok and Facebook, when you open their link on its own. After a stream has ended, its site can need some hours to make a video of it.',
  },
  'bot-check': {
    message:
      'Grabmux still works, and you did nothing wrong. YouTube asked for proof that you are not a bot. This often depends on the internet connection, and it can pass after a while. Other sites are not affected.',
  },
  stuck: {
    message:
      'A program that Grabmux works with stopped working, also at the second try. Close other apps or restart your device, and try again.',
  },
  'file-too-large': {
    message:
      'Drives and memory cards with the format FAT32 take no file over 4 GB. Choose another folder, then continue. Or download the video in a lower quality.',
  },
  folder: {
    message:
      'The download is paused. The folder may be locked, moved or disconnected. Make it available or choose another one, then continue.',
  },
  unknown: {
    message: 'Grabmux does not recognise this problem. Try again, and check the log if it returns.',
  },
}
