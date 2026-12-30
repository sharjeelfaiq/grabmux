import type { FailureKind } from '@app/facts/problems/failures'

/**
 * What a search result says below the name of each page about a message (GM-376): the answer first,
 * in 120 to 160 characters. tests/search.spec.ts checks the length. The page itself shows the texts
 * of problems.ts.
 */
export const DESCRIPTIONS: Record<FailureKind, string> = {
  private:
    'Only people chosen by its owner can watch a private video, so Grabmux cannot save it. What to do if the video is yours, and what to do if it is not.',
  removed:
    'The video is gone from its site, so there is nothing left to save. Check that the link is the one you wanted, or ask the owner for the video.',
  unavailable:
    'The video may have been removed, the link may be wrong, or it may not be shown where you are. What to check in your browser before you try it again.',
  'refused-site':
    'The engine of Grabmux refuses some websites, such as those known for copies without permission. Grabmux does not get around that. What you can do.',
  'home-address':
    'A page tried to send Grabmux to an address in a home network. Grabmux opens only public addresses. What to do, also when a VPN or proxy is the reason.',
  'not-public':
    'With your sign-in, Grabmux could see a video that may not be for everyone. It saves public videos only. How to check whether this one is public.',
  withheld:
    'The site does not hand out this video and gave no reason. It may be gone, or be an episode of a short drama. What to check in your browser first.',
  'members-only':
    'Only paying members of the channel can watch this video. Grabmux saves public videos only, so it does not save it for members either. What you can do.',
  purchase:
    'This video has to be bought, rented or watched with a subscription. Grabmux does not save such videos, also not after you paid. Where to watch it.',
  preview:
    'Without a subscription, the site plays only the first part, often 30 seconds. Why Grabmux does not save that part, and where to look for the whole.',
  password:
    'Some videos on Vimeo have a password. If its owner gave it to you, Grabmux uses it once to read the video and does not save it. How to enter it.',
  'wrong-password':
    'The site refused the password for this video. Look at capital letters and spaces, try it in your browser, or ask the owner for the present one.',
  region:
    'The owner of the video chose the countries where it can be watched, and yours is not one of them, so Grabmux cannot save it. Whom you can ask.',
  live: 'Grabmux could not record this live stream, or it has just ended. Its site can need some hours to make a video of it. When to paste the link again.',
  'not-live':
    'The link opens a page for live streams, and this channel is not live now. How to find a recording of a stream that has ended, and save that one.',
  upcoming:
    'The page of the video is there, but the video itself has not started yet, so there is nothing to save before that. What to press once it has begun.',
  drm: 'DRM is a lock that lets only certain players show a video. Grabmux does not save copy-protected videos and does not try to get around the lock.',
  'age-check':
    'YouTube shows this video only to adults who are signed in. When Grabmux can save it with the optional sign-in, and what to do if it is your own video.',
  'sign-in':
    'The site shows this video only to people who are signed in, or it has had too many requests from you. How long to wait, and how to check the link.',
  story:
    'Instagram shows stories only to people who are signed in, and most of them for one day. How to check whether this one is still there, step by step.',
  'story-ended':
    'Your sign-in works, but Instagram has nothing at this link any more. Most stories end after one day. Where to look for one that its owner has kept.',
  'account-check':
    'Instagram doubts the account whose sign-in Grabmux uses, so Grabmux stops. What to look at in your browser before you open another story with it.',
  'no-video':
    'The post has only photos or text. Grabmux saves videos and their sound, so there is nothing to save here. Check that the link is the right one.',
  elsewhere:
    'The post has no video of its own, only a link to another page. Open that page in your browser, and paste its address into Grabmux instead.',
  'bot-check':
    'YouTube sometimes asks for proof that a person is asking. Grabmux cannot prevent this. What the message means, and what you can try. Nothing is sure to help.',
  'no-files':
    'You chose to save only the files beside a video, like its preview picture or subtitles, and the site gave out none of them. What you can do now.',
  'rate-limit':
    'The site has had too many requests from your connection and has slowed it down for now. Wait an hour, then let Grabmux read the video again.',
  network:
    'The site could not be reached. Check your connection, VPN, proxy and firewall. Grabmux keeps the unfinished file, so the download can go on later.',
  server:
    'Other websites can be reached, but this site answers with an error. Grabmux keeps the unfinished file and goes on with the queue. When to try again.',
  stuck:
    'A program that Grabmux works with did nothing for ten minutes, or the system ended it, also at the second try. What to do now, step by step.',
  proxy:
    'The proxy did not answer, or it did not accept the name and password. Grabmux does not go around it. How to test the connection in Settings.',
  'proxy-kind':
    'Parts of a video and some streams need a plain HTTP proxy, and yours is of another kind, such as SOCKS5. How to save the video in spite of that.',
  refused:
    'The links from which a video is downloaded work only for a while, and these may have run out. How to get new ones and start the download again.',
  extraction:
    'Websites change from time to time, and then the download engine of Grabmux needs an update. Where to find it, and what to do if there is none yet.',
  'disk-full':
    'There is not enough space for the picture, the sound and the finished file. The download is paused and nothing is lost. How to let it go on.',
  'file-too-large':
    'Drives, sticks and cards with the format FAT32 take no file over 4 GB, however much space is free. How to save this larger video all the same.',
  folder:
    'Grabmux could not write to the folder that you chose. It may be locked, moved or on a drive that is not connected. How to let the download go on.',
  merge:
    'Picture and sound were both downloaded, but putting them into one file failed. Both are kept. How to try it again without a second download.',
  check:
    'Grabmux looks at every finished file for picture, sound and the right length, and something was missing in this one. What you can do now, step by step.',
  engine:
    'One of the programs that Grabmux needs is missing or was changed, maybe by your antivirus. How to install Grabmux again and keep your settings.',
  unknown:
    'Grabmux has no better words for this problem yet. Try it again first. If it returns, copy the log and tell us, so that we can find the reason.',
}
