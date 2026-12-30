export interface Explanation {
  title: string
  message: string
  /**
   * The one thing to do next: ask for another link, read this link again, start
   * the same download again, continue a paused one, or nothing that Grabmux can help with.
   */
  next: 'another-link' | 'read-again' | 'try-again' | 'continue' | 'merge-again' | 'none'
}

/** Every way a video can fail, with the text that the window shows. */
export const FAILURE_TEXTS = {
  private: {
    title: 'This video is private',
    message: 'Only people chosen by its owner can watch it, so Grabmux cannot save it.',
    next: 'another-link',
  },
  removed: {
    title: 'This video was removed',
    message: 'It is no longer on YouTube, so it cannot be saved.',
    next: 'another-link',
  },
  unavailable: {
    title: 'YouTube says this video is not available',
    message:
      'It may have been removed, the link may be wrong, or it may not be shown where you are.',
    next: 'another-link',
  },
  'refused-site': {
    title: 'Grabmux does not save from YouTube',
    message:
      'Its download engine refuses this website, for example because it is known for copies without permission. Grabmux does not get around that.',
    next: 'another-link',
  },
  'home-address': {
    title: 'This leads to an address that is not public',
    message:
      'The page points to a home network or to this device. For your safety, Grabmux opens public addresses only.',
    next: 'another-link',
  },
  'not-public': {
    title: 'Not confirmed as a public video',
    message: 'YouTube does not say that everyone can watch it. Grabmux saves public videos only.',
    next: 'another-link',
  },
  withheld: {
    title: 'YouTube does not give out this video',
    message:
      'It gave no reason. The video may have been removed, or it is an episode of a short drama that Grabmux cannot save.',
    next: 'another-link',
  },
  'members-only': {
    title: 'This video is for channel members',
    message: 'Only paying members of the channel can watch it. Grabmux saves public videos only.',
    next: 'another-link',
  },
  purchase: {
    title: 'This video has to be paid for',
    message: 'YouTube sells or rents it, or shows it only to subscribers. Grabmux cannot save it.',
    next: 'another-link',
  },
  preview: {
    title: 'YouTube plays only a short part of this video',
    message:
      'All of it is for paying subscribers. Grabmux does not save a part as if it were the whole.',
    next: 'another-link',
  },
  password: {
    title: 'This video has a password',
    message:
      'Its owner gave it only to some people. If you have it, Grabmux uses it once to read the video, and keeps it nowhere.',
    next: 'read-again',
  },
  'wrong-password': {
    title: 'This password was not accepted',
    message: 'Check it for capital letters and spaces, then type it again.',
    next: 'read-again',
  },
  region: {
    title: 'This video is blocked in your country',
    message: 'Its owner has not made it available where you are.',
    next: 'another-link',
  },
  live: {
    title: 'This live stream cannot be saved now',
    message:
      'To record a running stream, open its link on its own. If it has ended, try again in a few hours, when the site has made a video of it.',
    next: 'another-link',
  },
  'not-live': {
    title: 'This channel is not live now',
    message:
      'Open the link again when the stream has started. Streams that have ended are saved like other videos, if the site keeps them.',
    next: 'read-again',
  },
  upcoming: {
    title: 'This video has not started yet',
    message: 'There is nothing to save before that.',
    next: 'read-again',
  },
  drm: {
    title: 'This video is copy-protected',
    message:
      'YouTube sends it only with copy protection (DRM). Grabmux does not save protected videos.',
    next: 'another-link',
  },
  'age-check': {
    title: 'YouTube asks for your age',
    message: 'This video is shown only to signed-in adults, so Grabmux cannot save it.',
    next: 'another-link',
  },
  'sign-in': {
    title: 'YouTube asks for a sign-in',
    message:
      'It shows this video only to people who are signed in, or it has had too many requests from you. Wait a while, then try again.',
    next: 'read-again',
  },
  story: {
    title: 'YouTube did not show this story',
    message:
      'It shows stories only to people who are signed in, and most of them for one day. This one may have ended.',
    next: 'read-again',
  },
  'story-ended': {
    title: 'This story has ended',
    message:
      'YouTube shows most stories for one day, and there is nothing at this link any more. The owner may also have removed it.',
    next: 'another-link',
  },
  'account-check': {
    title: 'YouTube wants to check your account',
    message:
      'Open YouTube in your browser with this account and read what it says. Then open no more stories with Grabmux for a while.',
    next: 'none',
  },
  'no-video': {
    title: 'There is no video in this post',
    message: 'Grabmux saves videos and their sound, not photos or text.',
    next: 'another-link',
  },
  elsewhere: {
    title: 'There is no video of YouTube in this post',
    message:
      'It only links to another page. If the video is there, open that page and paste its own link here.',
    next: 'another-link',
  },
  'bot-check': {
    title: 'YouTube has paused this for now',
    message:
      'YouTube asked for proof that you are not a bot. This often depends on the internet connection and can pass after a while.',
    next: 'read-again',
  },
  'no-files': {
    title: 'YouTube has nothing of what you chose',
    message:
      'You wanted only the files beside this video, and it has none of them. You can save the video itself.',
    next: 'none',
  },
  'rate-limit': {
    title: 'YouTube is limiting your connection',
    message: 'It has had too many requests from you. Wait an hour, then try again.',
    next: 'read-again',
  },
  network: {
    title: 'YouTube could not be reached',
    message:
      'Check your internet connection, then try again. If it goes through a proxy, choose that in Settings under Internet.',
    next: 'try-again',
  },
  stuck: {
    title: 'Grabmux had to give up on this video',
    message:
      'Part of Grabmux stopped working twice. Close other apps or restart your device, then try again.',
    next: 'try-again',
  },
  server: {
    title: 'YouTube does not send this video now',
    message:
      'Your internet connection works, but YouTube answers with an error or breaks off. Try again later.',
    next: 'try-again',
  },
  proxy: {
    title: 'The proxy does not let Grabmux through',
    message:
      'It does not answer, or it wants another name or password. Check it in Settings under Internet, then try again.',
    next: 'try-again',
  },
  'proxy-kind': {
    title: 'This does not work with your proxy',
    message:
      'Parts and some streams need a plain HTTP proxy. Save the whole video, or choose another proxy in Settings under Internet.',
    next: 'none',
  },
  refused: {
    title: 'YouTube refused to send the video',
    message: 'Its download links may have expired. Read the video again to get new ones.',
    next: 'read-again',
  },
  extraction: {
    title: 'Grabmux could not read this video',
    message: 'YouTube may have changed something.',
    next: 'read-again',
  },
  'disk-full': {
    title: 'The drive is full',
    message: 'The download is paused. Free some space or choose another folder, then continue.',
    next: 'continue',
  },
  'file-too-large': {
    title: 'The file is too large for this drive',
    message:
      'This drive or card takes no file over 4 GB. Choose another folder and continue, or download a lower quality.',
    next: 'continue',
  },
  folder: {
    title: 'The save folder cannot be used',
    message:
      'It may be locked, moved or disconnected. Make it available or choose another folder, then continue.',
    next: 'continue',
  },
  merge: {
    title: 'Picture and sound could not be joined',
    message: 'Both were downloaded, but the finished video could not be made from them.',
    next: 'merge-again',
  },
  check: {
    title: 'The finished file is not complete',
    message: 'Grabmux checked it and found a problem, so it was not saved as a finished video.',
    next: 'merge-again',
  },
  engine: {
    title: 'Part of Grabmux is missing or damaged',
    message: 'Your antivirus may have removed it. Install Grabmux again to repair it.',
    next: 'none',
  },
  unknown: {
    title: 'Something went wrong',
    message: 'Grabmux does not know this problem. Try again, and send a report if it comes back.',
    next: 'try-again',
  },
} as const satisfies Record<string, Explanation>

const NOTHING_FOUND: Explanation = {
  title: 'Grabmux found no video on this page',
  message:
    'Nobody tested Grabmux with YouTube. The page may have no video, or it shows it in a way that Grabmux cannot read.',
  next: 'another-link',
}
/** What is said in another way about a site that nobody tested. */
export const UNTESTED_TEXTS: Partial<Record<keyof typeof FAILURE_TEXTS, Explanation>> = {
  'no-video': NOTHING_FOUND,
  unavailable: NOTHING_FOUND,
  extraction: {
    title: 'Grabmux could not read this page',
    message: 'Nobody tested Grabmux with YouTube, so it may not work there.',
    next: 'another-link',
  },
  'age-check': {
    title: 'This video has an age limit',
    message: 'Grabmux saves such videos only from sites where it can use your sign-in.',
    next: 'another-link',
  },
  elsewhere: {
    title: 'The video is on another site',
    message: 'The page only shows it. Open the video there and paste its own link.',
    next: 'another-link',
  },
}
