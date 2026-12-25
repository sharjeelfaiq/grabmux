# Sites

Grabmux saves single videos from YouTube, TikTok, Facebook and Instagram. `shared/src/sites.ts` names
the sites and `shared/src/site-links.ts` knows the forms of their links. yt-dlp does the reading, as
it does for YouTube.

| Site      | Links                                                                    | What differs from YouTube                                            |
| --------- | ------------------------------------------------------------------------ | -------------------------------------------------------------------- |
| YouTube   | watch, youtu.be, shorts, live, embed                                     | -                                                                    |
| TikTok    | video, photo, and the short links of the Share button                    | Picture and sound are one file. A post with photos has only sound.   |
| Facebook  | watch, reel, videos, share, fb.watch and posts                           | Has HD and SD without numbers beside other qualities.                |
| Instagram | reel, p, tv, stories, highlights and the short links of the Share button | Often asks for a sign-in. A post can hold photos and several videos. |

- The part of a link that follows a person around, like `igsh`, `_r` or `share_id`, is cut off before
  anything else happens. It is never sent, saved or written to a log.
- A video is named by its site and its ID there, like `tiktok:7300000000000000001`. One of YouTube has
  only its ID, as in the first versions, so old histories stay as they are.
- The sound of a video whose picture and sound are one file is taken out of it without converting it.
- The YouTube sign-in is used only for YouTube.
- No automatic test contacts any of these sites. The samples in `desktop/tests/samples` were made with
  yt-dlp's own code from made-up pages.

## Sign-in

TikTok, Facebook and Instagram may show even public videos only to people who are signed in. Then the
apps offer an optional sign-in, with the rules in [AGENTS.md](../AGENTS.md).

1. The link is always read as a guest first.
2. If the site asks for a sign-in and one is saved, yt-dlp reads the link again with it.
3. `shared/src/backend/engines/say-public.ts` passes on what the site says about who can see the video.
   "Private", and no answer at all, both end with a refusal.

yt-dlp's own fields do not have this, so the names come from what the sites' pages are known to contain.
They were tested only with made-up answers. If a site uses other names, Grabmux refuses such a video too
often, but never too seldom.

## Stories and highlights of Instagram

They work only with the Instagram sign-in (GM-150). yt-dlp has no support for stories of Facebook.

- Before the first one, both apps say that the account may appear among the viewers, and that only
  stories the user may save should be saved.
- Stories of private accounts, and stories for close friends, are left out.
- Photos are left out too, and the app says how many there were.
- A video of a story is named by its page, like `instagram:stories/kites/3570766765028588803`, and one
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
