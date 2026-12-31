# Sites

Grabmux saves videos from YouTube, TikTok, Facebook, Instagram, X, Reddit, Vimeo, Dailymotion, Twitch,
Kick, Pinterest, Snapchat, LinkedIn, Threads, Bluesky, SoundCloud, Bandcamp and Mixcloud. `shared/src/facts/sites/sites.ts` names the sites.
`shared/src/facts/sites/site-links.ts`, `video-site-links.ts`, `stream-site-links.ts` and `post-site-links.ts` beside it know the forms of their links. yt-dlp does the reading, as
it does for YouTube.

| Site        | Links                                                                    | What differs from YouTube                                                                                |
| ----------- | ------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------- |
| YouTube     | watch, youtu.be, shorts, live, embed                                     | -                                                                                                        |
| TikTok      | video, photo, and the short links of the Share button                    | Picture and sound are one file. A post with photos has only sound.                                       |
| Facebook    | watch, reel, videos, share, fb.watch and posts                           | Has HD and SD without numbers beside other qualities.                                                    |
| Instagram   | reel, p, tv, stories, highlights and the short links of the Share button | Often asks for a sign-in. A post can hold photos and several videos.                                     |
| X           | posts on x.com and twitter.com, and t.co                                 | Each size exists twice, as a whole file and as picture and sound apart. A post can hold several videos.  |
| Reddit      | posts, redd.it, v.redd.it and the short links of the Share button        | Picture and sound are always apart. A post can link to a video of another site.                          |
| Vimeo       | vimeo.com, its player, and videos in channels, groups and showcases      | Picture and sound are apart. A video can have a password or copy protection.                             |
| Dailymotion | video, dai.ly and its players                                            | Picture and sound are one file. Captions of its speech recognition are marked as automatic.              |
| Twitch      | clips, and recordings under videos, v or a channel                       | Recordings can have many hours. Picture and sound are one file, and the sound alone is there too.        |
| Kick        | clips and videos of a channel                                            | No link works without the channel, so it is a part of the video's name.                                  |
| Pinterest   | pins, and pin.it                                                         | A pin can show a video of another site.                                                                  |
| Snapchat    | Spotlight, and the short links of the Share button                       | One file of 540 by 960. Stories do not work.                                                             |
| LinkedIn    | posts, feed/update, and lnkd.in                                          | One post has up to three numbers. Only the address of a file names its size.                             |
| Threads     | posts on threads.com and threads.net                                     | One post can hold photos and several videos, and quote another post.                                     |
| Bluesky     | posts on bsky.app                                                        | Has the file that was uploaded, beside copies in fixed sizes. A post can quote another one with a video. |
| SoundCloud  | tracks, sets, profiles, the player, and on.soundcloud.com                | Many tracks play for guests only for 30 seconds.                                                         |
| Bandcamp    | tracks and albums at the address of an artist                            | What is given away is offered in many files. The others play as MP3.                                     |
| Mixcloud    | shows, playlists, profiles and the player                                | The same sound in three ways. Only one of them is a whole file.                                          |

- The part of a link that follows a person around, like `igsh`, `_r` or `share_id`, is cut off before
  anything else happens. It is never sent, saved or written to a log.
- A video is named by its site and its ID there, like `tiktok:7300000000000000001`. One of YouTube has
  only its ID, as in the first versions, so old histories stay as they are.
- The sound of a video whose picture and sound are one file is taken out of it without converting it.
- The YouTube sign-in is used only for YouTube.
- No automatic test contacts any of these sites. The samples in `desktop/tests/samples` were made with
  yt-dlp's own code from made-up pages, and so was that of Threads with our own reader. Those of Vimeo, Dailymotion, Twitch, Kick, Pinterest, Snapchat, LinkedIn, Bluesky, SoundCloud, Bandcamp and Mixcloud are real answers with every name and
  address replaced.

## Sign-in

Most other sites may show even public videos only to people who are signed in. Then the
apps offer an optional sign-in, with the rules in [AGENTS.md](../AGENTS.md).

1. The link is always read as a guest first.
2. If the site asks for a sign-in and one is saved, yt-dlp reads the link again with it.
3. `shared/src/backend/engines/additions/say-public.ts` passes on what the site says about who can see the video.
   "Private", and no answer at all, both end with a refusal.

yt-dlp's own fields do not have this, so the names come from what the sites' pages are known to contain.
They were tested only with made-up answers. If a site uses other names, Grabmux refuses such a video too
often, but never too seldom.

## Posts of X and Reddit

- yt-dlp names their videos by the file. No link leads to that, so `sites/post-names.ts` gives them the ID of
  the post, like `x:1900000000000000001` and `reddit:1kite01`.
- Both sizes of X hold the same recording. Grabmux takes picture and sound apart, because X names the right
  sizes only there (measured with two posts on 2026-12-25).
- A post can link to any page of the internet. yt-dlp may read only X or Reddit for them (`onlyFrom` in
  `video/read-details.ts`), and Grabmux says that the video is elsewhere.
- Short links of Reddit are followed by yt-dlp's general code, because only Reddit knows where they lead. If such
  a post links to another site, that page is opened once, and the result is refused.
- X does not say whether an ID never existed or its post was deleted, so both are "not available".
- With a sign-in, every account in the answer has to be open, also the one of a quoted post. If X leaves that out,
  the video is refused.
- On 2026-12-25 Reddit refused every guest on the owner's connection. Its answers in the tests are made up.

## Vimeo and Dailymotion

Neither has a sign-in in Grabmux, because both show their public videos to everyone.

- yt-dlp cannot read Vimeo's own pages without an account. Vimeo's public player works for guests, but wants to
  know on which page it is. Grabmux names its own address, `https://grabmux.app/` (`sites/vimeo.ts`). It never names
  another page. Where an owner allows only some websites, Vimeo refuses, and Grabmux says that the video is not
  available.
- The names of the copy-protected streams of Vimeo have `/drm/` in their addresses. yt-dlp would notice that only while
  downloading, so Grabmux leaves them out while reading, and refuses a video that has nothing else.
- Vimeo gives one bitrate for picture and sound together. The sizes shown were compared with a real video on
  2026-12-25: 126 MB shown, 121 MB saved.
- A video that its owner has not listed has a key in its link, like `vimeo:900000001-abc123def4`. A private link of
  Dailymotion, which begins with `k`, is refused.
- **Password.** When Vimeo asks for one, both apps show a field. The password goes to yt-dlp for this one reading,
  as an option that the log shows as `HIDDEN`. It is kept nowhere. The download uses what was read. If that is too old, the
  password is asked again.
- What is sold or rented (`/ondemand/`) is refused before anything is asked.
- **Lists.** Profiles, channels, groups and showcases of Vimeo, and profiles and playlists of Dailymotion, open like
  those of YouTube. yt-dlp does not ask for the titles of a showcase and of all lists of Dailymotion, so
  `additions/name-lists.ts` adds them to the same request. Vimeo's other lists give titles, but no lengths or dates.
- yt-dlp reads Dailymotion's video files with requests like those of a normal browser. Dailymotion accepts nothing
  else, and the videos are public (GM-135).

## Twitch and Kick

Both work without a sign-in, and Grabmux offers none. Only clips and recordings of finished streams are saved.
Running streams are for GM-196.

- **The link of a channel** opens its recordings with the newest first. The clips have a link of their own, which ends
  with `/clips`. The list says that a stream that is still running cannot be saved yet, and a recording that is still
  being made has no tick. At most 1000 clips are listed: the newest of Kick, and the most watched of Twitch, which has no
  other order.
- **Recordings for subscribers only** have no tick in a list, and a single one is refused with the reason.
- **Long recordings** arrive in thousands of pieces, which yt-dlp writes to the drive one after the other. After a break,
  the download goes on with the next piece. `desktop/tests/engine/long-recording.test.ts` tries this with five hours.
  Saving a recording of 5 GB in 600 pieces took at most 76 MB of memory for yt-dlp and 40 MB for FFmpeg on
  2026-12-25.
- A recording needs its size twice on the drive until it is checked, like every video. Grabmux says so before it starts.
- Twitch deletes most recordings after some days or weeks, and mutes parts with music that somebody owns. Those parts are
  silent in the saved file too.
- Twitch offers some clips once more in a form for phones, cut at the sides. Grabmux leaves that out.
- `additions/name-lists.ts` keeps the dates of Twitch's recordings, and what is running or only for subscribers. It also
  asks Kick for its newer clips, which yt-dlp does not find: on 2026-12-25 four new clips of two channels were "not found"
  without it. Kick states the length of its clips wrong by up to seven seconds, so it is
  counted from the pieces of the clip. A wrong length no longer stops a download (GM-525), but the page shows it and parts
  are chosen by it, so the count stays.
- Kick accepts only requests like those of a normal browser. yt-dlp makes them, and the videos are public (GM-135).

## Pinterest, Snapchat, LinkedIn, Threads and Bluesky

They work without a sign-in, and Grabmux offers none. Only single posts are saved, no boards, accounts or feeds.

- `additions/post-sites.ts` is a file of Grabmux for yt-dlp. On 2026-12-25 yt-dlp found nothing on the pages of
  Snapchat, which had changed. The file reads what these pages tell search engines about their video. For LinkedIn it
  adds the size, the account, the day and the length, and the numbers of a post that yt-dlp does not know.
- **Threads** is not known to yt-dlp (looked at on 2026-12-31), so `additions/post-sites.ts` reads the post itself (GM-563). The
  page of a post has its facts as data, together with other posts that Threads recommends, so only the one with the ID of
  the link is taken. If that post has no video but quotes one that has, the quoted video is saved. Threads needs requests like
  those of a normal browser, which yt-dlp makes, and never gets a sign-in.
- **Bluesky** lets people ask that only those with an account see their posts. The public answer has such posts anyway.
  Grabmux refuses them and says that a sign-in is needed.
- A copy of Bluesky that is larger than the uploaded file was only stretched, so it is not offered.
- A pin or a post that only links to another site is explained, as on Reddit. Short links can lead anywhere, so
  `problemOfPost` looks at where the files are.
- **Tumblr** is not in the list. It could not be tried on 2026-12-25, because the name server of the owner's connection
  does not know its address. yt-dlp can read it.

## SoundCloud, Bandcamp and Mixcloud

They have only sound, so `isMusic` in `shared/src/facts/sites/sites.ts` changes the words of the app to "track" and leaves out
every choice with a picture. `shared/src/backend/sites/music.ts` completes what yt-dlp says about a track.

- **SoundCloud** plays many tracks to guests only for 30 seconds. yt-dlp marks these parts, and would save them as if
  they were whole. Grabmux refuses them with the reason `preview`. The link of a private track ends with a secret
  word, so it is refused before anything is read.
- A short link of SoundCloud can open a track, a set or a person. yt-dlp then reads only its first entry, and the app
  opens the list.
- **Bandcamp** gives a track without a price as FLAC too, which has all of the sound. WAV, AIFF and ALAC hold the same
  in larger files, so they are left out. Tracks that must be bought have no file at all, or an MP3 to listen to. Only
  what everyone can hear is saved.
- The page of an artist on Bandcamp lists albums, and Grabmux has no list of lists for it. Artists with an address of
  their own are not recognised.
- **Mixcloud** names the codec only of the copies in pieces. The whole file holds the same sound, so it gets
  those facts.
- `shared/src/backend/engines/additions/music-lists.ts` completes the lists, as `name-lists.ts` does for other sites. yt-dlp
  gives only the addresses for SoundCloud and Mixcloud, and no lengths for Bandcamp.

On 2026-12-25 all three sites answered on the owner's connection. Six tracks were saved and checked: two of
SoundCloud, three of Bandcamp and one of Mixcloud.

## Stories and highlights of Instagram

They work only with the Instagram sign-in (GM-150). yt-dlp has no support for stories of Facebook.

- Before the first one, both apps say that the account may appear among the viewers, and that only
  stories the user may save should be saved.
- Stories of private accounts, and stories for close friends, are left out.
- Photos of a story are saved as pictures in the largest size that Instagram gives, unchanged. Photos in posts stay out.
- Someone who opens many stories with other programs than Instagram's own can get a warning or lose the account, so both
  apps say this too. Only a link that the user opens is read, once.
- `shared/src/backend/engines/additions/read-stories.ts` reads the page of the story (GM-324), because Instagram answers yt-dlp's
  own request with the error 500 since about September 2026. If the page does not say who may see a story, the story is
  left out. If Instagram wants to check the account, Grabmux says so and stops.
- A video or photo of a story is named by its page, like `instagram:stories/kites/3570766765028588803`, and one
  of a highlight like `instagram:stories/highlights/18090946048123978#3570766765028588803`. So
  "Download again" finds the right one as long as the story is there.
- In a list of links they are refused, because the list goes to the queue without this notice.

## Try real links

Only on a home connection, and only with public videos that you may save:

```
npm run trial
```

in `desktop/`. It asks for the links, and then reads and saves one after another with the code and the
settings of the app, checks each file and deletes it again. It ends with a short text for each link:
whether it was saved, the seconds for the details, the qualities, and the error. That text has no link
and no title. The links and the logs stay in `desktop/.dev`, which never goes into the repository.

On a phone, the same is done by hand with a test version of the app.

## Results

On 2026-12-25 the owner tried links of TikTok, Facebook and Instagram with a test app on their phone, and
all three sites worked. How many links and which qualities was not noted.

One episode of a short drama on TikTok failed. TikTok sent the page, but answered with the number 203009
instead of the video, and yt-dlp 2026.12.12 has no support for TikTok's pages of short dramas either.
Grabmux says that the site gives out no video. Whether such an episode plays without an account is not
known yet.
