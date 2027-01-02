import { REPORT_PAGE } from '@app/app-info'
import { explain, failureMessage, type FailureKind } from '@app/facts/problems/failures'
import type { KnownSite } from '@app/facts/sites/sites'
import { OLDER_TEXTS } from '@/content/older-texts'
import { has, isPcAhead } from '@/lib/site'

/** Each of these pages links it at its end. Its button in the app has another name in older versions. */
const FORM = REPORT_PAGE ? 'our form' : 'the feedback form'

export interface Answer {
  group: 'video' | 'youtube' | 'pc'
  /** What the message means, beyond what the app already says. */
  meaning: string
  steps: string[]
  more?: string
}

export const GROUPS = {
  video: 'The video itself',
  // At 320 wide, Safari would leave the last word alone (GM-642).
  youtube: 'YouTube or your\u00a0connection',
  pc: 'Your device or the finished file',
} as const

/** A site that these messages are about. YouTube never shows them. */
const SITE_OF: Partial<Record<FailureKind, KnownSite>> = {
  preview: 'soundcloud',
  story: 'instagram',
  'story-ended': 'instagram',
  'account-check': 'instagram',
  elsewhere: 'reddit',
}

/** What the published versions say. */
export function textOf(kind: FailureKind) {
  const { title, message } = {
    ...explain(kind, SITE_OF[kind]),
    ...(!has('newTexts') && OLDER_TEXTS[kind]),
  }
  // Without a sign-in, the app offers one here (GM-206).
  if (kind === 'age-check' && has('ageLimit'))
    return { title, message: failureMessage({ kind, site: 'youtube', signIn: 'none', log: null }) }
  // The app names the website of the link here.
  return kind === 'refused-site'
    ? { title: title.replace('YouTube', 'this website'), message }
    : { title, message }
}

/** Where the new look has moved something to. */
const VERSIONS = has('look') ? 'Settings, App, Updates and versions' : 'Settings, App'
const PROXY = has('look') ? 'Settings, Internet, Proxy and connection' : 'Settings, Internet'

/** One answer for each problem that the app can show. A missing one stops the type check. */
export const ANSWERS: Record<FailureKind, Answer> = {
  private: {
    group: 'video',
    meaning:
      'The owner of the video limits who can watch it. Grabmux saves public videos only, also when you use a YouTube sign-in.',
    steps: [
      'If the video is yours, change who can watch it in YouTube Studio, or download it there.',
      'If it is not yours, ask its owner for the file.',
    ],
  },
  removed: {
    group: 'video',
    meaning: 'YouTube no longer has the video, so there is nothing left to download.',
    steps: [
      'Check that the link is the one you wanted.',
      'Ask the owner whether they still have it.',
    ],
  },
  unavailable: {
    group: 'video',
    meaning: 'YouTube did not say more than this. Several reasons can lead to the same answer.',
    steps: [
      'Open the link in your browser. If the video does not play there, Grabmux cannot save it either.',
      'Copy the address again from the browser and paste it into Grabmux.',
    ],
  },
  'refused-site': {
    group: 'video',
    meaning:
      'Grabmux uses yt-dlp to read videos. It refuses some websites, such as those that are known for copies without permission.',
    steps: ['Look for the video on the page of the people who made it.'],
  },
  'home-address': {
    group: 'video',
    meaning:
      'A page on the internet should have no reason to look at the devices in your home. Grabmux stops such a request before it is sent.',
    steps: [
      'Open the page in your browser, and paste the link of the video itself.',
      'Some VPN and proxy programs give every website a made-up address. Turn them off and try again.',
    ],
  },
  'not-public': {
    group: 'video',
    meaning:
      'You use an optional sign-in, and with it the website shows you more than others can see. Grabmux saves public videos only, and the website did not say that this one is public.',
    steps: [
      'Open the link in a private window of your browser. If the video plays there, delete the sign-in in Settings and choose “Read the video again”.',
    ],
  },
  withheld: {
    group: 'video',
    meaning:
      'The website answered with a number and no reason. TikTok does this for some episodes of short dramas, and for videos that are gone.',
    steps: [
      'Open the link in a private window of your browser. If the video does not play there, Grabmux cannot save it either.',
      `If it plays there, tell us in ${FORM}, without the link if you want to keep it to yourself.`,
    ],
  },
  'members-only': {
    group: 'video',
    meaning:
      'The channel shows this video only to people who pay for a membership. Grabmux does not save such videos, also not for members.',
    steps: ['Watch it on YouTube, or ask the channel for the file.'],
  },
  purchase: {
    group: 'video',
    meaning:
      'Films, shows and some other videos have to be bought, rented or watched with a subscription. Grabmux does not save them, also not after you paid.',
    steps: ['Watch it on YouTube or where you bought it.'],
  },
  preview: {
    group: 'video',
    meaning:
      'Without a subscription, the website plays only the first part of this one, often 30 seconds. Grabmux does not save it, because you would get a file that ends in the middle.',
    steps: ['Look for the same track on the page of the artist, or buy it there.'],
  },
  password: {
    group: 'video',
    meaning:
      'Some owners on Vimeo protect a video with a password. Grabmux does not look for it or try to get around it.',
    steps: [
      'Paste the link of the video on its own.',
      'Type the password that its owner gave you, and choose “Read the video”.',
      'If you have none, ask the owner for it.',
    ],
    more: 'Grabmux uses the password once and does not save it. If the download has to start again much later, it asks once more.',
  },
  'wrong-password': {
    group: 'video',
    meaning: 'The website checked the password and refused it. The owner may also have changed it.',
    steps: [
      'Type it again, and look at capital letters and spaces.',
      'Open the link in your browser and try the password there.',
      'If it is refused there too, ask the owner for the present one.',
    ],
  },
  region: {
    group: 'video',
    meaning:
      'The owner chose the countries where the video can be watched, and yours is not one of them.',
    steps: ['Ask the owner whether they can make it available where you are.'],
  },
  live: {
    group: 'video',
    meaning: `Grabmux could not record this stream, or it has just ended. After that, its site can need some hours to make a video of it.${isPcAhead ? ' The app for Android cannot record streams yet.' : ''}`,
    steps: [
      'Wait until the stream has ended and can be watched from start to end on its site.',
      'Then paste the link again.',
    ],
  },
  'not-live': {
    group: 'video',
    meaning: 'The link opens a page for live streams, and this channel is not live now.',
    steps: [
      'Open the channel on its site and look for a recording of the stream.',
      'If there is one, paste the link of that recording.',
    ],
  },
  upcoming: {
    group: 'video',
    meaning: 'The page of the video exists already, but the video itself is not published yet.',
    steps: ['Wait until it has been published.', 'Choose “Read the video again”.'],
  },
  drm: {
    group: 'video',
    meaning:
      'DRM is a lock that lets only certain players show a video. Grabmux does not save locked videos and does not try to get around the lock.',
    steps: ['Watch it on YouTube.'],
    more: 'Sometimes only some qualities of a video are locked. Grabmux then offers the others and tells you that a quality may be missing.',
  },
  'age-check': {
    group: 'video',
    meaning: `YouTube shows this video only to people who are signed in and old enough. Grabmux saves it only with the optional sign-in of an account that may watch it, and does not look for a way around the age limit.${isPcAhead ? ' The app for Android cannot save it yet.' : ''}`,
    steps: [
      'If you have an account that may watch the video, use its sign-in. Take a spare account, because YouTube may ban one that is used this way.',
      'If the video is yours, you can also download it in YouTube Studio.',
    ],
  },
  'sign-in': {
    group: 'youtube',
    meaning:
      'Facebook and Instagram show many videos only to people who are signed in. Instagram also asks for it after a few videos, whoever you are.',
    steps: [
      'Wait an hour, then choose “Read the video again”.',
      'Open the link in a private window of your browser. If the video does not play there, Grabmux cannot save it either.',
    ],
  },
  story: {
    group: 'video',
    meaning:
      'Instagram shows stories only to people who are signed in, and a story ends after a day unless its owner keeps it as a highlight. Stories of private accounts and for close friends are never saved.',
    steps: [
      'Open the link in your browser, signed in. If the story does not show there, it has ended.',
      'If Grabmux has no Instagram sign-in yet, choose “Use an Instagram sign-in”. Use a spare account, because Instagram may ban one that is used this way.',
      'Then choose “Read the video again”.',
    ],
  },
  'story-ended': {
    group: 'video',
    meaning:
      'Your sign-in works, but Instagram has nothing at this link any more. Most stories end after a day, and their owners can remove them sooner.',
    steps: [
      'Open the profile in your browser. Its owner may keep the story as a highlight, which has a link of its own.',
    ],
  },
  'account-check': {
    group: 'youtube',
    meaning:
      'Instagram doubts the account whose sign-in Grabmux uses. Grabmux stops then, and does not look for a way around it.',
    steps: [
      'Open Instagram in your browser with this account and read what it says.',
      'Open no more stories with this account for a while.',
    ],
  },
  'no-video': {
    group: 'video',
    meaning: 'The post has only photos or text. Grabmux saves videos and their sound.',
    steps: ['Check that the link is the one of the post with the video.'],
  },
  elsewhere: {
    group: 'video',
    meaning:
      'The post has no video of its own, only a link to another page. Grabmux reads the post, and never the page behind such a link.',
    steps: [
      'Open the post in your browser and follow its link.',
      'If the video is there, copy the address of that page and paste it into Grabmux.',
    ],
  },
  'bot-check': {
    group: 'youtube',
    meaning:
      'A bot check is the question of a site whether a person or a program is asking. YouTube decides on its own servers when it asks. Grabmux cannot prevent it, and on some connections it happens with every video.',
    steps: [
      `${isPcAhead ? 'On Windows, choose' : 'Choose'} “Keep it and remind me later”. The video waits in your queue, and some hours later Grabmux tells you that you can try again. It asks YouTube nothing before you want it.`,
      'To try now, use another connection first, like the hotspot of your phone. This uses mobile data.',
      'If you use a VPN, turn it off.',
      'Then choose “Try again”. None of these steps is sure to help.',
    ],
    more: 'After this message, Grabmux also offers an optional YouTube sign-in. It does not always get past the check, and YouTube may ban an account that is used this way. If you try it, use a spare account and never your main one. Your answer can always be no.',
  },
  'no-files': {
    group: 'video',
    meaning:
      'You chose to save only the files beside a video, like its preview picture or its subtitles, and the site did not give out any of them.',
    steps: [
      'Open the video on its site and check that it is still there.',
      'Try again later, or save the video itself.',
    ],
  },
  'rate-limit': {
    group: 'youtube',
    meaning: 'YouTube received many requests from your connection and has slowed it down for now.',
    steps: ['Wait an hour.', 'Choose “Read the video again”.'],
  },
  network: {
    group: 'youtube',
    meaning: `When the connection drops during a download, Grabmux tries three more times and waits longer each time. ${has('look') ? 'If the internet is gone, it then waits and goes on by itself. Otherwise it stops' : 'After that it stops'} and keeps the unfinished file, so the download can go on from where it was.`,
    steps: [
      'Open youtube.com in your browser to check your connection.',
      'If you use a VPN, a proxy or a firewall, check that it lets Grabmux through.',
      'Choose “Try again”.',
    ],
  },
  server: {
    group: 'youtube',
    meaning:
      'Other websites can be reached, but YouTube answers with an error or breaks off again and again. Grabmux keeps the unfinished file and goes on with the other videos of the queue. After three such videos in a row it stops asking.',
    steps: [
      'Open the video in your browser. If it does not play there either, wait some hours.',
      'If you use a VPN, a proxy or a firewall, check that it lets Grabmux through.',
      'Choose “Try again”.',
    ],
  },
  stuck: {
    group: 'pc',
    meaning:
      'Grabmux works with yt-dlp and FFmpeg. If one of them does nothing for ten minutes, or the system ends it, Grabmux tries once more. Here that did not help either. The other videos of the queue go on.',
    steps: [
      'Choose “Try again”.',
      'If it returns, restart your device and try once more.',
      'If the save folder is on a stick, a card or a network drive, choose a folder on the device itself.',
    ],
  },
  proxy: {
    group: 'youtube',
    meaning:
      'Grabmux goes to the internet through a proxy, and the proxy did not answer or did not accept the name and password. Grabmux does not go around it.',
    steps: [
      `Open ${PROXY} and choose “Test the connection”.`,
      'Compare the address, name and password with those from the person who looks after your network.',
      'If you need no proxy, choose “No proxy” there.',
    ],
  },
  'proxy-kind': {
    group: 'youtube',
    meaning:
      'FFmpeg, the program that fetches parts of a video and some streams, knows only plain HTTP proxies. Yours is of another kind, such as SOCKS5.',
    steps: [
      'Save the whole video instead of a part.',
      `If your network also has an HTTP proxy, enter its address in ${PROXY}.`,
    ],
  },
  refused: {
    group: 'youtube',
    meaning: "YouTube's download links work only for a while. They may have run out.",
    steps: ['Choose “Read the video again” to get new links.', 'Start the download again.'],
  },
  extraction: {
    group: 'youtube',
    meaning:
      'YouTube changes its pages from time to time. The download engine, yt-dlp, then needs an update. Grabmux itself usually does not.',
    steps: [
      'If the button “Install update and try again” is there, choose it.',
      `If not, open ${VERSIONS} and choose “Check now” under Download engine. Install an update if there is one.`,
      'If the engine is up to date, there is no fix yet. Try again later.',
    ],
  },
  'disk-full': {
    group: 'pc',
    meaning: has('joinWhileSaving')
      ? 'There is not enough space for the video. Most need little more than their own size, and a live stream needs about twice its size for a while. What was downloaded is kept.'
      : 'There is not enough space for the picture, the sound and the finished file. Until they are joined, a video needs about twice its size. What was downloaded is kept.',
    steps: [
      'Free some space, or choose “Change folder” to save to another drive.',
      'Choose “Continue download”.',
    ],
    more: `On a phone, the message is “The phone is full”.${has('look') ? ' With no space at all, Grabmux cannot open and says that the device is full. Free some space and open it again.' : ''}`,
  },
  'file-too-large': {
    group: 'pc',
    meaning:
      'Drives, sticks and memory cards with the format FAT32 take no file over 4 GB, however much space is free. This video is larger. What was downloaded is kept.',
    steps: [
      'Choose “Change folder” and take a folder on another drive, then “Continue download”.',
      'Or save the video in a lower quality, so that its file stays under 4 GB.',
    ],
  },
  folder: {
    group: 'pc',
    meaning: 'Grabmux could not write to the folder that you chose. What was downloaded is kept.',
    steps: [
      'If the folder is on a USB stick, another drive or a network, connect it again.',
      'If the folder is locked or gone, choose “Change folder” and pick another one.',
      'Choose “Continue download”.',
    ],
  },
  merge: {
    group: 'pc',
    meaning:
      'YouTube sends its best picture and sound apart. Both arrived, but putting them into one file failed. Both files are kept.',
    steps: [
      'Check that the drive has free space.',
      'Choose “Merge again”. Nothing is downloaded a second time.',
      `If it fails again, start the download again. If that fails too, copy the log and tell us in ${FORM}.`,
    ],
  },
  check: {
    group: 'pc',
    meaning:
      'Grabmux looks at every finished file for picture, sound and the right length. Something was missing, so it did not call the video saved.',
    steps: [
      'Choose “Merge again” if the button is there. Nothing is downloaded a second time.',
      'If that does not help, start the download again.',
    ],
  },
  engine: {
    group: 'pc',
    meaning:
      'Grabmux checks its own programs before it uses them. One of them is missing or was changed, so it is not used.',
    steps: [
      'Download the installer again from this website and check it as described there.',
      'Install it over the present version. Your settings and history stay.',
    ],
  },
  unknown: {
    group: 'pc',
    meaning: 'This is a problem that Grabmux has no better words for yet.',
    steps: [
      'Choose “Try again”.',
      `If it returns, choose ${has('look') ? '“Log and report”, then “Copy log”,' : '“Copy log”'} and tell us about it in ${FORM}. Read the log first, because it names the video${REPORT_PAGE ? '' : ' and the form is public'}.`,
    ],
  },
}

/** Messages that came after Windows 1.6.0 and Android 1.0.0. */
const SINCE_THE_LOOK: readonly FailureKind[] = [
  'server',
  'stuck',
  'file-too-large',
  'story-ended',
  'account-check',
]
/** The messages that a published version can show. Only they have a page. */
export const PROBLEMS = (Object.keys(ANSWERS) as FailureKind[]).filter(
  (kind) => has('look') || !SINCE_THE_LOOK.includes(kind),
)
