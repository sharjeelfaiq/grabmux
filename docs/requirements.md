# Requirements

What Grabmux has to do, updated on 2026-12-24 to match what was built. It is based on the
owner's document of 2026-12-22. [Changes since then](#changes-since-the-first-document)
are listed at the end. [requirements-check.md](requirements-check.md) names the code and
the test for each point.

Grabmux is a free Windows desktop app that saves a YouTube video at the highest quality
YouTube offers. It uses yt-dlp to fetch the video and FFmpeg to merge it. It runs on the
user's PC, with no server and no Grabmux account. This document is about the desktop app.
[android/requirements.md](android/requirements.md) says how the Android app does the same.

## Scope

| Included                                     | Not included                                                 |
| -------------------------------------------- | ------------------------------------------------------------ |
| Single public videos and Shorts              | Playlists, channels and live streams                         |
| Best quality, or a chosen maximum resolution | Editing, trimming or re-encoding                             |
| Audio-only download                          | Private, members-only, purchased or copy-protected videos    |
| Progress, cancel and merging again           | Sites other than YouTube                                     |
| Queue, resume, subtitles and history (1.1)   | macOS, Linux, iPhone and web versions                        |
| Windows 11, 64-bit                           | Any way around YouTube's bot check, or a promise to avoid it |

## Functional requirements

| ID  | Requirement                | Done when                                                                                                                                                                                                                                                                                                                      | Version |
| --- | -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------- |
| F1  | Accept a pasted link       | watch, youtu.be and Shorts links work. Anything else is rejected with a reason                                                                                                                                                                                                                                                 | 1.0     |
| F2  | Show what it points to     | Title, channel, length and picture appear before the download                                                                                                                                                                                                                                                                  | 1.0     |
| F3  | Offer quality choices      | Only resolutions the video really has are listed, with an estimated size when known                                                                                                                                                                                                                                            | 1.0     |
| F4  | Default to best quality    | One click downloads the best video and audio available                                                                                                                                                                                                                                                                         | 1.0     |
| F5  | Merge into one file        | The saved file plays with picture and sound, and temporary files are gone                                                                                                                                                                                                                                                      | 1.0     |
| F6  | Show progress              | Percent, speed and time left update at least once a second                                                                                                                                                                                                                                                                     | 1.0     |
| F7  | Cancel a download          | It stops within 2 seconds, and the user chooses to keep or delete partial files                                                                                                                                                                                                                                                | 1.0     |
| F8  | Choose the save folder     | The choice is remembered. The default is the Windows Downloads folder, and one button goes back to it                                                                                                                                                                                                                          | 1.0     |
| F9  | Update the download engine | A newer yt-dlp or Deno is found at launch and installed without reinstalling Grabmux                                                                                                                                                                                                                                           | 1.0     |
| F10 | Queue several links        | They run one at a time in order. One failed video does not stop the rest                                                                                                                                                                                                                                                       | 1.1     |
| F11 | Resume after interruption  | A download continues from its partial file after a network drop, restart or crash                                                                                                                                                                                                                                              | 1.1     |
| F12 | Save audio only            | The best audio stream is saved in its original codec                                                                                                                                                                                                                                                                           | 1.0     |
| F13 | Save subtitles             | Chosen languages are saved beside the video or inside it, and automatic captions are marked                                                                                                                                                                                                                                    | 1.1     |
| F14 | Keep a local history       | Saved videos can be opened, shown in their folder, dragged into another program, removed from the list or cleared                                                                                                                                                                                                              | 1.1     |
| F15 | Light and dark themes      | Grabmux follows Windows, and Settings can choose light or dark. Ctrl with + and − makes everything larger or smaller, and the size is kept                                                                                                                                                                                     | 1.4     |
| F16 | Keep the PC awake          | Windows does not go to sleep by itself during a download, a merge or the queue. The screen may turn off                                                                                                                                                                                                                        | 1.5     |
| F17 | Tell when it ends          | The taskbar button shows the progress. It is red after a failure until Grabmux is in front, and yellow while a queue is paused. While another window is in front, Windows tells when a download or the queue ends. This can be turned off. The sound can be chosen from five of Grabmux and all short ones of Windows (GM-573) | 1.5     |
| F18 | Paste several links        | Up to 100 links of single videos, one on each line, go to the queue together with the default quality. Each is read in its turn. Links that cannot be used are listed with the reason                                                                                                                                          | 1.5     |
| F19 | Try again in the queue     | A failed video can wait in the queue again with the same choices and its kept files, unless the video itself is the reason. Its log can be opened and copied                                                                                                                                                                   | 1.5     |
| F20 | Audio as M4A               | Audio only can be saved as M4A from YouTube's AAC stream, without conversion. If a video has none, the original format is used and the window says so                                                                                                                                                                          | 1.5     |
| F21 | Feedback form              | Settings and failure messages open the form on GitHub in the browser. Grabmux sends nothing itself and adds nothing to the address                                                                                                                                                                                             | 1.5     |
| F22 | Open a video from a link   | `grabmux://video/<video ID>`, also with `?t=90`, or `grabmux://open/<encoded link>` for every site, opens Grabmux and shows that video, also when Grabmux is already open. It never starts a download by itself. The installer registers the address                                                                           | 1.6     |
| F23 | Save without waiting       | While the details of one link are read, one button saves the video with the default quality. The same reading goes on for the queue. Waiting videos that the user has not started keep waiting, and a video is not added twice                                                                                                 | next    |
| F24 | Use a copied link          | When Grabmux comes to the front, a copied link of a video is put into the empty link field, once. Nothing is saved without a press. A notification while Grabmux is behind other windows is off at first. Settings turns both off                                                                                              | next    |

## More sites and functions

The owner decided on 2026-12-25 that Grabmux gets more sites and more of what yt-dlp can do, in both
apps and free for everybody (GM-135). The scope above describes the published versions. These
functions are planned or being built, and each one moves into the table above when a version with it
is published.

[yt-dlp-options.md](yt-dlp-options.md) lists every option of yt-dlp, and says where it is in Grabmux or why it
is left out.

| ID  | Function                                                                                                      | Tickets                                    |
| --- | ------------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| F25 | Download only on Wi-Fi or without a data limit                                                                | GM-215                                     |
| F26 | Preview versions of the download engine                                                                       | GM-203                                     |
| F27 | Say when a site offers only low quality                                                                       | GM-221                                     |
| F28 | MP3 and more sound formats, converted only on request                                                         | GM-176, GM-177                             |
| F29 | Title, channel, date, cover, chapters and music details in the file                                           | GM-178 to GM-180, GM-182                   |
| F30 | More sites: TikTok, Facebook, Instagram and later others. Each keeps its own name, link, messages and queue   | GM-140 to GM-148, GM-151, GM-167 to GM-172 |
| F31 | An optional sign-in for each site that needs one, also for stories and age-restricted videos                  | GM-149, GM-150, GM-206                     |
| F32 | All videos of a post, playlist or channel, with a choice by date, length or words                             | GM-144, GM-156 to GM-162                   |
| F33 | Search YouTube in the app                                                                                     | GM-164                                     |
| F34 | Names and folders of files                                                                                    | GM-165                                     |
| F35 | More subtitle languages and formats, also without the video                                                   | GM-183, GM-184                             |
| F36 | The language of the sound, the kind of picture, and a largest size                                            | GM-185 to GM-187                           |
| F37 | The picture and the description as files of their own                                                         | GM-181, GM-188                             |
| F38 | Only a part of a video, clips, one file for each chapter, and sponsor parts                                   | GM-191 to GM-194                           |
| F39 | Record a live stream, also one that is planned                                                                | GM-196, GM-198                             |
| F40 | A speed limit, several pieces at once, a proxy and IPv4 only                                                  | GM-200 to GM-202                           |
| F41 | Presets, links from a text file, and a time for the queue                                                     | GM-204, GM-205, GM-218                     |
| F42 | Search and tidy the history, and move it to a new device                                                      | GM-216, GM-217, GM-584                     |
| F43 | WhatsApp statuses, on Android                                                                                 | GM-211 to GM-213                           |
| F44 | A notice when downloads break for everyone, and which sites work                                              | GM-173, GM-208, GM-229                     |
| F45 | Use the history again: download a video once more, copy its link, and say when it was saved before            | GM-235, GM-236                             |
| F46 | Change the quality and format of waiting videos, and undo what was removed                                    | GM-237, GM-238                             |
| F47 | Failed downloads stay in the history with their reason and log, until the video is saved or the entry removed | GM-239                                     |
| F48 | Save a video from a terminal, on Windows                                                                      | GM-268                                     |
| F49 | Let an AI app find, read, save and stop videos through MCP, on Windows and only if the user allows it         | GM-269, GM-333                             |
| F50 | Watch the saved videos one after the other inside Grabmux, or with Shuffle                                    | GM-267, GM-584                             |
| F51 | Keep working in the background, on Windows with an icon beside the clock and a question when closing          | GM-273 to GM-275                           |
| F53 | Save the new videos of a kept playlist or channel by itself, once a day or once a week                        | GM-282                                     |
| F54 | Send saved videos between the phone and the PC, in both directions                                            | GM-283                                     |
| F55 | Read the words below a video and what is said in it, search them, copy them and save them as a text           | GM-284, GM-580                             |
| F56 | Sort saved videos into collections of one's own, and see, search and watch only one of them                   | GM-285                                     |
| F57 | Play saved sound inside Grabmux, also with the screen off                                                     | GM-286                                     |
| F58 | Give a video a name of its own, before it is saved and afterwards                                             | GM-334                                     |
| F59 | Paste, Statuses and Downloading in the menu of the app icon, on Android                                       | GM-344                                     |
| F60 | Mark saved videos, photos and sound as favourites, and see and play only these                                | GM-328                                     |
| F61 | List everything that Grabmux can do, say what a new version brought, and give at most one short hint a day    | GM-338                                     |
| F62 | Send Grabmux to a friend: one sentence with the address of the website                                        | GM-343                                     |
| F63 | Renew the download engine without asking, if allowed once, and try failed videos again                        | GM-342, GM-579                             |
| F64 | Show the saved subtitles while a video plays, in three sizes                                                  | GM-341                                     |
| F65 | Go on where a long video was stopped, also when it is only listened to                                        | GM-341                                     |
| F66 | Choose several saved videos at once, and share, sort, send, remove or delete all of them                      | GM-308                                     |
| F67 | Drag waiting videos and whole lists into another order                                                        | GM-311                                     |
| F68 | Find words that are said in the saved videos, and play the video from there. Find those below them too        | GM-331, GM-580                             |
| F69 | Show what can be installed on one page: both apps, and the terminal and the AI apps that come with Windows    | GM-575                                     |
| F70 | Back up the saved videos with their files, and bring them back                                                | GM-574                                     |
| F71 | Save or back up into Google Drive: its folder on a PC, its app on a phone                                     | GM-574                                     |

These rules hold for all of them:

- **Conversion:** only when the user chooses something that needs it. Best quality stays untouched.
- **Sign-in:** optional, for each site by itself, with the rules in `AGENTS.md`.
- **Browser-like requests:** only for public videos on sites that accept nothing else, never for a
  sign-in page.
- **Untested sites:** allowed with a clear notice.

What stays out: copy-protected (DRM), private, members-only, rented and purchased videos, ways around
a bot check or a country block, cookies read from browsers, passwords of accounts, accounts of Grabmux,
sending anything about the use of Grabmux without a yes, free command lines and plugins of yt-dlp, and
photos, except those of stories (GM-324).

### The terminal

[terminal.md](terminal.md) explains the command `grabmux`. It is only for Windows, because phones have no terminal of
that kind. It has a few options of its own, and passes nothing that is typed on to yt-dlp. `--file` saves the links of a
text file one after the other (GM-333).

### AI apps

[ai-apps.md](ai-apps.md) explains the nine tools for AI apps. They are only for Windows, because AI apps on a phone cannot
start a program there. They are off at first, and the user allows them in Settings. Two of them look into the saved videos
and have a switch of their own (GM-333). Settings shows what AI apps did last, and stops all of them with one press.

### Playlists

- The videos of a playlist wait in the queue as one row with one quality. The row says how many are
  saved, waiting and not saved, and can be started, paused, moved, changed, tried again and removed.
- The files go into a folder with the name of the playlist inside the save folder. On request their
  names start with their place in the playlist, like `07 - Title`.
- The size is estimated from the length and the quality, because each video is read only when its
  turn comes. The app warns when there is too little space, and still lets the user start.
- A video that fails does not stop the others. A bot check stops the whole queue, like always.
- After a restart nothing starts by itself. The row goes on where it was.
- More than 100 videos have to be confirmed, with their number and the estimated size.

### Channels

- A link of a YouTube channel shows its videos, Shorts, finished live streams and playlists, as far as
  the channel has them. YouTube tells the newest first.
- The newest 10 are ticked at first. The user can take the newest 50, all, or single ones. Members-only
  videos are marked and cannot be ticked.
- The files go into a folder with the name of the channel. Everything else works as for a playlist.

### TikTok profiles and collections

- A link of a public TikTok profile shows its videos with the newest first, like a channel. A
  collection is shown like a playlist. Ticks, filters, marks and "Follow this collection" work as there.
- TikTok lists are always read without a sign-in. On 2026-12-25 TikTok showed profiles to guests, but
  answered for two public collections without any video. The app then says that TikTok may want a
  sign-in, and that single videos work. A private profile is refused.
- yt-dlp marks its code for the lists of one sound, effect or tag on TikTok and for Instagram profiles
  as not working, and has none for Facebook pages. Links to them get a message that says so.

### Subtitles

- YouTube's machine translations are behind a button, with a field to find a language, and are marked in the list and in
  the name of the file. YouTube makes them from its automatic captions, so a video without those has none. Settings never
  choose a translation by themselves.
- Files are SRT, VTT, ASS, LRC or a text without times. Inside a video, subtitles are kept in the way of that file,
  whatever was chosen.
- Automatic captions show each line once more while the next one appears. In a text, such a line stands only once. In real
  subtitles nothing is left out, because there a repeated line was said again.
- Settings can remember up to three languages. Real subtitles are taken before automatic captions, and any region of a
  language counts. In the queue and in lists, each video is looked at when its turn comes.
- A language that is missing never stops a video. The app names it, and says whether the video does not have it or the
  site was asked too often. Grabmux does not try again by itself.

### The text of a video

- What is said can be read before a video is saved, and later in its menu under Saved and while watching it. It is made from the
  subtitles or automatic captions that the site has. Nothing is recognised from the sound.
- It stands in paragraphs with their times. A new one begins after a silence of four seconds, or with the next sentence once there
  are enough words. Automatic captions often have no sentences, so there a paragraph also ends by its length.
- It begins with a language from Settings, or else with the one that is spoken, where real subtitles come before automatic
  captions. The other languages can be chosen, and automatic captions are marked.
- A search shows only the paragraphs with these words. Copying and saving take what is shown then.
- Several words are found in any order, and words in quotation marks only as they stand there, like in the search for titles.
- A press on a time plays the saved video from there, also in a part, a split video and one without its sponsor parts. Files that
  were cut before version 1.7.0 of the Windows app and 1.2.0 of the Android app do not say how, so there the times are only shown.
- The text of a saved video is read from this device, also without internet, if it is kept (see below). Any other text stays in
  memory until Grabmux is closed or six others were read. It goes nowhere unless the user copies or saves it, or asks for it in an
  AI app.
- The terminal prints it with `--text`, and AI apps have the tool `read_text`.

#### The words below a video

- Most posts say in the words below them what they are about, like a recipe or the names of things. These words come with
  everything else that a site says about a video, so nothing more is asked for them (GM-580).
- When a video, a sound or a photo is saved, Grabmux keeps them as they stand, with their lines: at most 10,000 letters. A later
  download of a post that lost its words does not delete the ones that are here.
- A video or photo of a post without words of its own has those of the post.
- Read the text shows them first, under "The words below it", and "What is said" below them. The line in the menu of a saved video
  leads to them also if the video has no subtitles, and nothing is asked for the text of a photo.
  A site that had no subtitles is not asked again, except YouTube, which can make its captions later.
- Each line begins on the side where its own language does. The words can be selected.
- A link in them is only text until somebody presses it. Then Windows or Android asks, with the whole address. Only `http` and `https` addresses without a user name in them open, and only in the browser.
- Words that say no more than the title, apart from spaces and capital letters, are not shown or found a second time.
- A WhatsApp status has none.
- Nothing in them is carried out. On every way they are text from strangers.

### Search in what is said

- When a video with subtitles is saved, Grabmux keeps its text. It takes a language from Settings, or else the one that is spoken,
  and real subtitles before automatic captions. If these subtitles are saved too, nothing more is asked. Otherwise the site is
  asked once more, behind the downloads.
- The videos matter more. If a text cannot be loaded, the download says nothing about it, and Grabmux does not ask again by itself.
  After a bot check it asks that site for no text.
- "Keep the text of saved videos" in Settings is on at first. Whoever switches it off can delete the texts there. The same line
  says how many there are and how much room they take up.
- The texts of older videos come with one press, which first says how often the sites are asked. It is one video after the other
  with 5 seconds between them and a minute after each 20, can be stopped, and ends by itself at the first sign that a site had
  enough. A video without subtitles or one that is gone is not asked for again.
- The one search shows titles first, and below them "In the text": the video, the time and the sentence with the words marked. Up to
  20 videos are shown, each with its first 3 places and the number of the others. Automatic captions are marked, because they can
  be wrong.
- Several words may stand in any order and be parts of others. Capital letters and accents make no difference, also in Arabic,
  Urdu and Hindi. Words in quotation marks have to stand like this. A sentence may go on in the next paragraph.
- A press plays the video 3 seconds before the sentence. If the file is missing, or does not say how it was cut, the text opens
  with these words. "More places" opens it too.
- Below that stands "In the words below it": the videos with the words below them, with the sentence and the words marked. They come
  last, because many of these words are only advertising. A press opens them with Read the text.
- "Keep the text of saved videos" is one switch for both, and the room that both take up is counted there.
- For older videos the same button brings the words below them too. A video whose text is here already needs one request, and any
  other up to two.
- Removing a video from the list removes both, as soon as that cannot be undone any more, and at the latest after the next
  start of Grabmux.
- The copy for another device takes the texts along only if the user ticks that. The line says how many and how large they are, at
  most 24 MB of the newest ones. The words below the videos go first, because they are short and their post may be gone.
- Sending a video to the other device takes the words below it along, if they are kept there too. What is said does not go with it.
- The texts have a file of their own, `texts.db` (`texts-of-grabmux.db` on Android). The database with the settings and the list is checked at each start and copied
  each week, and would become many times as large. A damaged index is made again from the texts. A damaged file is begun again,
  and the button for older videos fills it. Only the words of posts that are gone from their site are lost then.
- The terminal prints what it finds with `--find`. AI apps have the tool `search_saved`, if the user
  allows it (GM-333). Only this tool gives them the words below a video, with a mark that says so.
- Left out: texts made from the sound, a search by meaning, texts of videos that are not saved, comments, and sorting videos by
  their words.

### Collections

- A collection is a list with a name in Grabmux. The files stay where they are, and a video can be in several.
- A video goes into one from its menu, and many go at once from the collection itself. The first one is made there too, so nobody
  who does not want collections sees more than one entry in a menu.
- Once there is one, their names stand on one line above the saved videos. A press shows only that one, also while searching and
  watching.
- They can be renamed and moved. Removing one keeps its videos and files. Two cannot have the same name, and 100 is the most.
- A list that the user keeps can put its new videos into one. That counts for videos that join the queue after it was chosen.
- They move to another device in the copy, and join those with the same name there. A video that was taken out of the list and
  comes back is in its collections again.

### Languages of the sound

- If a site offers the sound in several languages, the panel has a line for it. The list says which one is the original,
  which ones are dubbed, which of these by a machine, and which have descriptions for people who cannot see the picture.
  This is what YouTube says about them.
- Without a choice, the original is saved. Up to five languages fit into one video file, and players start with the first
  one that was chosen. A file with only sound has one language.
- The language is written into the file, whether or not the other details are. Nothing is converted for it.
- For lists and the queue, one language can be chosen before the videos are read. A video without it gets its usual sound,
  and the app says so. Tracks with descriptions are never taken for such a wish.
- Settings have no language of the sound, so that nobody gets a dubbed video without asking for it.

### Files beside the video

- More choices can also save the preview picture (GM-181), in the largest size that the site has. If that one is
  missing, the next smaller one is taken. For lists the same choice stands below the quality.
- A JPG and a PNG are saved as the site sends them. A WebP becomes a JPG of the same size, because not every program can
  open WebP. The picture has the same name as the video and lies beside it, or in the folder of its chapters.
- The subtitles stand in the same place (GM-184). A tick takes the languages from Settings that the video has, or its first
  one, and the row Subtitles offers all of them and the type of the file. For lists, one language and the type are chosen
  there.
- Three more files say where a video came from (GM-188). The description is a text that begins with title, channel, day and
  link. On Windows, another file opens the page with a double click. Phones have no such file, so the link is only in the
  text there. The details file is JSON for other programs: title, channel, site, link, day, length, views and tags.
- Grabmux writes these files itself and only from what everyone can read on the page. yt-dlp's own details file also has
  the addresses of the streams with the user's IP address, so it is never saved.
- All of these files are off at first, and are offered for lists too.
- Each of these files can be saved without the video. The panel says so then, and one button brings the video back. If
  nothing is left to save, for example because the video has no subtitles, the panel says that before anything starts.
- A picture that could not be saved never costs the video. The app says that it is missing. If only such files were
  wanted and the site has none of them, the app says that instead, also in the queue.

### Type of the picture, frame rate, HDR and file type

- These are only behind More choices, for one video that was read. Without a wish nothing changes: the best picture is
  saved. For the queue and lists they are not offered, because nobody knows yet what each video has.
- The user can prefer H.264, H.265, VP9 or AV1, leave out HDR and get at most 30 pictures a second. Only what makes a
  difference for the video is shown. The resolutions in the panel are then those that have such a picture.
- WebM is offered for VP9 and AV1 with Opus or Vorbis, and MOV for H.264 and H.265 with AAC. These fit without
  conversion. Neither gets a cover, because WebM has no place for one and players do not show one in MOV.
- A list shows every version with its resolution, type, frame rate and size, and one of them can be chosen.
- If a site has changed its versions before the download starts, the nearest one is saved, and the app says so.

### Largest file size of a video

- More choices has a largest size: 16, 25, 50 or 100 MB, or an own number. For lists and the queue it stands below the
  quality and counts for each video. A file with only sound has none.
- Grabmux takes the best version whose picture and sound fit together, and never a higher resolution than the chosen
  one. Nothing is converted. Only if nothing fits otherwise does it take the smallest sound of the video.
- The resolution and the estimated size are shown before the start. If no version fits, the app says so and offers the
  smallest one. If a site gives no sizes, it says that it cannot promise the limit.
- A megabyte counts as a million bytes here, and 2% are left for the rest of the file, because other programs count
  differently. The app shows sizes like Windows does, so a file of "15.9 MB" can be too large for 16 MB.
- If the saved file is larger than the limit all the same, a note under the download says so.

### Only a part of a video

- The user chooses chapters, drags the two ends, or types the times, like `1:05` or `1:02:03`. Up to 50 parts of a video
  can be saved in one go. Each becomes a file of its own, and the parts after the first one wait in the queue.
- Only the needed piece is downloaded, and FFmpeg reads it from the site. Some sites have streams that FFmpeg cannot open.
  Then the whole video is downloaded, cut on the device and deleted. The app says so before the start.
- **Normal cut:** nothing is converted. A video can only begin with a full picture, so the file can begin a few seconds
  earlier, and the app says so. Sound and picture begin together.
- **Exact cut:** a switch that is off at first. Only the pictures from the start up to the next full one are made again, in
  the format of the video, and all others are copied without a change (GM-537). Sometimes that is also needed for the last
  few pictures. Each cut is checked at the seam. Where this is not possible, the whole picture of the part is converted to
  H.264 in the same resolution: when there is no full picture inside the part or none in the first minute, for H.264 in an
  MKV or WebM whose pictures are stored out of order, and for formats that the device cannot make. Videos with HDR are
  still saved without it. If the part happens to begin with a full picture, nothing is converted.
  H.264 is made with the encoder of Windows or of the phone (GM-527). Where there is none, as in an edition N of Windows
  without its media functions, the normal cut is kept.
- The sizes, the free space and the check of the finished file use the length of the part.
- The file name has the times, and the name of the chapter: `Title (Chapter, 0m13s to 0m22s) [id].mp4`. The history and
  the queue show the times too. Chapters and subtitles in the file count from its beginning.
- Saving a part does not count as saving the video, so lists still offer it.
- A piece that is read from the site cannot be continued after a stop. It starts again.

### Artist, album and number of a song

- A sound file gets the artist, the album, the number of the song and its year, if the site tells them (GM-182). Nothing
  is asked anywhere else. `song.ts` decides what is written, and only for files without a picture.
- YouTube also names the music that is only heard in a video. So its details count only if the title of the video names
  that song. Of TikTok, artist and album are used, and the text of the post stays the title.
- Without details, a title like "Artist - Song" is split only if the channel has the name of the artist, or if the site
  says that it is music and it is at most 10 minutes long. "(Official Video)" and the like are left out then.
- For a single video, the user can correct title, artist and album before saving. A corrected title is also used for the
  name of the file.
- An album is a list of YouTube Music, an album of Bandcamp, or a set that SoundCloud calls album, EP, single or
  compilation. Its songs get the name of the album and their places in it, unless the site knows them better.
- Settings, Files can save the songs of an album as `03 Song`. This is off at the start.

### One file for each chapter

- For a video with at least two chapters, More choices offers one file for each of them, for video and for sound.
  The user can leave out chapters, and keep the whole video too.
- The video is downloaded once and then split. Nothing is converted for this, so a video file can begin a few seconds
  before its chapter, and the app says so. Sound begins at the right place.
- The files go into a folder with the title of the video and are named `03 - Chapter.mp4`. The number is the place of
  the chapter in the video, also when others are left out. Each file has the chapter as title, the video as album, its
  number as track, and its own piece of the subtitles.
- The free space is checked for the video and all files together, and each file is checked like a whole video.
- If one chapter cannot be made, the whole video is saved as one file, and the app says so. If one file cannot be moved
  to the save folder, the others are taken back, and the next try needs no new download.
- The history has one entry for all files. It lists them, and each one can be opened.

### Sponsor parts

- Off by default, and only for videos of YouTube. Settings, Files can mark the parts as chapters or remove them. The user
  chooses which kinds count: sponsor, own advertising, requests to subscribe, beginning, end, preview, greeting, jokes
  and asides, and talking in a music video. The first three are chosen at the start.
- The parts come from [SponsorBlock](https://sponsor.ajay.app), where viewers mark them. The first time, the app says
  which server is asked and what it gets, and asks nobody before the user agrees. The data is under CC BY-NC-SA 4.0, so
  Settings names SponsorBlock.
- Below the video, the app says how many parts were found, how long they are and of what kind. One button saves this
  video unchanged. Parts that were marked for a video of another length are ignored, with the limits of yt-dlp.
- Removing converts nothing. What follows begins at the full picture before the end of a part, so a few seconds of the
  part can stay. The app says so. Sound is cut at the right place. A part stays if no full picture follows soon enough.
- Chapters, subtitles, parts of a video and one file for each chapter are counted in the shorter video, and the file
  check expects its length.
- Without parts or without an answer, the whole video is saved, and the app says which of both it was.

### Live streams

- A link to a stream that is running shows "Live now" and offers "Record from now", with the qualities of the stream and
  their size for an hour. Nothing from before that moment is fetched. This works for YouTube, Twitch, Kick, TikTok and
  Facebook. A channel link of Twitch and Kick, and `@name/live` of TikTok, opens the running stream. Without one, it shows
  the list of the channel.
- While it records, the app shows the recorded time and the size in place of a percentage. "Stop and save" ends it
  within a few seconds and always gives a file that plays. If the stream ends, the recording is saved by itself.
- If the connection or the stream breaks off, Grabmux waits up to 3 minutes and goes on. Then it saves what it has. The
  app says when something is missing.
- The user can choose a longest time or size. The recording also ends, and is saved, before the drive is full.
- Cancel asks first, because a recording cannot be made again. When the app is closed, it saves the recording. After a
  crash, "Save recording" makes the file from what is there.
- Streams are not put into the queue, because they do not wait. Parts, chapters, subtitles and sponsor parts are not
  offered for them.
- A stream that has just ended is saved like a video, if the site already has it. Members-only and other protected
  streams are refused like such videos.

### Planned streams and premieres

- For a stream or premiere of YouTube that has not started, the app shows the start in the time of the user. "Wait and
  record" records a stream from its start, and "Save when it is published" saves a premiere after its end. Both use the
  usual choices from Settings. Up to 10 can wait.
- YouTube is asked one hour before the start and at the start. If nothing is there, Grabmux looks again after 1, 3, 5 and
  later 10 minutes, for 3 hours. For a premiere it looks every 10 minutes, for 12 hours. A bot check or a removed video
  ends the waiting at once.
- If the start was moved, the new time is shown and used.
- Grabmux has to stay open on the PC, and says so. It keeps the PC awake for the last 12 hours.
- They wait beside the queue and do not hold it up. When a stream starts during another download, that download stops,
  keeps its files and goes on after the recording. While another stream is being recorded, the new one waits.
- Waiting can be ended. If the start was missed, by more than 10 minutes, the app says why and opens the video, to record
  the rest or to save the finished video.

### Presets

- All choices of a download can be saved under a name: the quality, the file type, the wishes for the picture, the
  largest size, the languages of the sound and the subtitles, one file for each chapter, and leaving sponsor parts in. A
  chosen part, the chapters that were left out and one exact version belong to one video, so they are not saved.
- Three come with the app: Best video, Music (MP3) and Small file (480p). The user can rename, change and delete them like
  all others, and bring them back. The cover of an MP3 follows Settings, where it is on at the start. There can be 20.
- They stand above the quality of a video, a list, several links and the videos in the queue, and are used with one
  press. Saving under a name that is there changes that preset. "Reset choices" goes back to the usual choices.
- One of them can be the default quality in Settings. Then it is also used for videos that go to the queue unread.
- A preset without subtitles of its own, like the first three, uses the languages from Settings.
- If a video lacks something, the panel says what is used instead. For a video that is read later, the entry in the
  history says it.

### Failed videos after a repair

GM-579. A site changes, a video fails, and a newer yt-dlp can read it a day later. Then nobody has to remember that video:

- Grabmux keeps with each failed video which version of yt-dlp was used last. Older entries have none and count as not tried.
- With "Keep downloads working by itself" switched on, it tries them by itself once a newer version is in use. Otherwise one
  line above the saved videos asks once for each new version, with Try again and a way to close it.
- It tries only videos whose reason was that the site has changed, from the last 30 days, and at most 20 with each version.
  Never after a bot check, a limit of the site, a missing sign-in, a private, removed or paid video, a country limit or copy
  protection.
- One goes after the other, and only while the user has started nothing else. If a site asks for proof or sets a limit, its
  other videos wait for the next version. Pausing the queue or cancelling one ends it for this version.
- What it does by itself uses no sign-in. After Try again, the sign-in of the user counts as always.
- Quality, subtitles, the rules for the connection, the speed and the time of the queue hold as for every download. On Android
  it does not wake the phone for this.
- One notification at the end names what was saved, like "Saved after all: Biryani in 10 minutes". A video that fails again
  stays in the list without a message.

### In the background

- While its window is open or hidden, the Windows app has an icon in the notification area. Windows 11 puts it with the hidden
  icons, and the user can move it out of there.
- Minimising takes the window off the taskbar, and only the icon is left. The first time, a notification says where it is.
- A click on the icon, starting Grabmux again, a link from another program and a click on a notification bring the window back
  as it was. The icon says what is being saved, how far it is and what waits. Its menu opens Grabmux, starts what waits and exits.
- The close button asks: Keep running, Exit or Cancel. The answer can count for every next time, and Settings, App, Close button
  changes it. Exit always asks while something is being saved, in the same question.
- The hidden app does everything that the open one does: downloads, the queue, recordings, planned streams and a chosen start
  time. The PC stays awake only while there is work. A saved video that is being watched is paused.
- Shutting down Windows, an update and the menu of the icon do not bring up the question, unless a download would be lost.
- Grabmux does not start with Windows by itself.
- On Android a service with a notification does the same since GM-102, see
  [android/requirements.md](android/requirements.md). There is no close button to ask about.

### A time for the queue

- "Start later" beside "Start queue" sets a time at which all waiting videos start, within the next 24 hours, and if wanted another
  one at which the queue pauses. Page Home shows it, and it can be changed or taken back.
- It counts once. The user sets a new time for the next night.
- On Windows, Grabmux must keep running, also with a hidden window, and the PC must be on. The app says so. The PC is kept awake until then only if the user
  ticks that.
- If the PC was asleep or Grabmux was closed at that time, nothing starts by itself later. Grabmux says so and offers to
  start now. A delay of up to five minutes is accepted.
- A pause stops the running video and keeps its files. The download goes on when the queue is started again.
- Start queue, also before the time, takes the place of the chosen start. A later pause stays.
- The clock of the device decides. A clock or time zone that changes never starts the queue twice.
- A site that asked for proof before is not asked again by such a start, see "After a bot check".

### Speed

- Settings, Internet can limit the speed, from 0.1 to 1000 MB per second. There is no limit at the start. It counts for
  downloads that begin after the change, and the time left takes it into account.
- While a video is downloaded, the app says that there is a limit, and one button takes it away for this video. The
  download goes on from its files, also after a change of the connection. A part of a video starts again.
- A part is downloaded by FFmpeg, which knows no limit in bytes. There, the limit follows from what the site says about
  the size of the video. Recordings of live streams are never slowed down.
- Some sites, such as Twitch and Dailymotion, send a video in many small pieces. Grabmux downloads up to 4 of them at
  once, see [speed.md](speed.md#load-several-pieces-at-once). Settings, Internet can turn this off. With a speed limit there
  is one at a time, because yt-dlp counts the limit for each piece.
- If the site answers one of several requests with an error, Grabmux goes back to one piece at a time. It does not try
  several again for this video until Grabmux is closed.
- If less than 64 KB per second arrive for 20 seconds, the site is asked for the addresses of the streams once more. The
  download goes on from its files if the site still offers the same streams. This happens once for each download, and
  never after a bot check or with a speed limit.

### The way to the internet

- Settings, Internet has three choices: the proxy of the system, which is the usual one, an own proxy, and none. An own one
  has an address with a port, and can be HTTP, HTTPS or SOCKS5. A name and a password are optional.
- It counts for everything that Grabmux asks for: videos, pictures, new versions of yt-dlp and of Grabmux itself.
- "Only IPv4" helps where a network offers IPv6 that does not work. Behind a proxy, the proxy decides that for itself.
  FFmpeg, which downloads parts and some streams, has no such choice and picks the address by itself.
- "Test the connection" asks YouTube and GitHub for a small page, and says whether the proxy, its password or a site is
  the trouble.
- FFmpeg knows plain HTTP proxies only. With another kind, a part of a video or such a stream fails with a clear message.
  Grabmux never lets FFmpeg go around the proxy instead.
- The proxy of the system can differ from site to site. yt-dlp gets the one that the system names for YouTube.
- An address, a name and a password are not in the copy for another device.
- This is for networks that need a proxy. Grabmux does not offer it against a block in a country or a bot check, and no
  text says so.

### Clips and links with a start time

- The link of a YouTube clip shows its video, with the clip as the chosen part. One button changes to the whole video and
  back. In a list of links, a clip is saved as a clip. yt-dlp reads the page of the clip and then the video, so this
  asks YouTube for one page more.
- A link with a start time, such as `?t=90`, `&t=1m30s`, `?start=90` or `#t=1:30`, shows the whole video. A button offers
  to save from that time. Nothing is left out by itself, and a time after the end is ignored.
- Shared and copied links and `grabmux://` addresses keep their start time. No site is told about it.

### Vimeo and Dailymotion

- Public videos of both sites with all resolutions and subtitles. No sign-in is offered, because both show them to
  everyone.
- Profiles, channels, groups and showcases of Vimeo, and profiles and playlists of Dailymotion, work like the
  lists of YouTube.
- If Vimeo asks for the password of a video, a field appears. The password is used once and kept nowhere. Videos
  with a password inside a list have no tick.
- What is sold, rented, copy-protected, private or blocked in the country is refused with the reason. yt-dlp would tell
  some sites a made-up address from another country. Grabmux switches this off for every site.

### Twitch and Kick

- Clips and recordings of finished streams in all qualities, without a sign-in. The size is shown before the download,
  also for many hours, and a download that was interrupted goes on.
- The link of a channel opens its recordings, and the link of its clips opens those. Collections of Twitch work too.
- Streams that are still running can be [recorded](#live-streams). Recordings for subscribers only are refused with the
  reason.

### Pinterest, Snapchat, LinkedIn, Threads and Bluesky

- Videos of public pins, Spotlight and posts, without a sign-in. A post of Bluesky or Threads with several videos shows them as a
  list. Posts with photos only, posts that link to another site and accounts that want a sign-in are explained.
- Tumblr is left out until somebody could try it.

### SoundCloud, Bandcamp and Mixcloud

- The sound of tracks that everyone can hear, as the site gives it and without a conversion. MP3 and M4A can be chosen
  as for other videos. There are no choices for a picture.
- Sets and profiles of SoundCloud, albums of Bandcamp, and playlists and profiles of Mixcloud work like the lists of
  YouTube.
- Tracks that play only after they were bought, private ones and those for subscribers are refused with the reason. So is a track of which
  the site plays only a short part, because the file would end in the middle.

### Search

- When the text in the field is no link, the button beside it says "Search YouTube". Nothing is sent
  before the user presses it or the Enter key, and a note says that the words go to YouTube.
- YouTube is always searched without a sign-in, 20 results at a time. Live streams, playlists and
  channels are marked. A result opens like a pasted link, and "Back to the results" leads back.
- Videos with a tick go to the queue with the usual quality from Settings.
- The words and the results are forgotten when the panel closes. The log leaves the words out.
- A bot check or a lost connection is explained like for a link.

### Names and folders of files

- Settings has three ready names: title, channel and title, date and title. Each can be with or without
  the ID of the video, and an example shows the result. There is no template to type.
- Folders for each site and for each channel can be turned on. A list that is added as a whole has its
  own folder, which can be turned off, and takes the place of the folder for the channel.
- The date of a file is the day of the download, or the day the video was published if the user wants
  that. What a site does not tell is left out.
- Names are cut to what Windows and Android accept, and a second file with the same name gets a number.
  A change here never renames or moves files that were saved before.

### A name of its own for a video

- For one video, Options has Name with a field that begins with the title of the site. For sound, "Title and artist" is
  this field. A list, a preset and a post with several videos have none.
- The name is used for the file, for the entry in Saved and the queue, and for the title inside the file. The pattern of Settings for channel,
  date and ID still counts, and the finished name of the file stands below the field.
- What Windows or Android refuse in a name is left out, and a long one is shortened. An empty field means the title of the site.
- Saved has "Change name". It changes the entry, the file and the files that Grabmux saved beside it, or nothing at all. If a
  name is taken, the file gets a number, and those beside it get the same one. A video in several files by chapter keeps the
  names of the chapters, and only its entry changes.
- Only a file that Grabmux saved is changed, with the same check as before it is deleted. If it is missing, open in
  another program or in a folder that cannot be changed, the message says so.
- Grabmux knows a video by its site and its ID, so "saved before", kept lists and "Download again" do not depend on the
  name. The search finds it by both.

### Filter and order

- "Filter and order" narrows a list by words in the title, the shortest and longest length, and the
  date. The filters work together, their number of videos is shown at once, and one press clears them.
  Only videos that are shown are saved.
- The list is saved in its own order, in reverse or with the newest first. The numbers of the files
  follow that order.
- YouTube tells dates in lists only like "3 months ago", so older ones are rough, and the app says so.
  Lists of Shorts tell neither dates nor lengths. Then the app names how many videos it has to read
  first, and reads them one after the other when the user presses the button. It stops when YouTube
  asks for a check.

## Quality rules

Grabmux re-encodes only when the user chooses something that needs it, like MP3 (GM-176). YouTube sends its best video and audio
separately, and FFmpeg joins them. The yt-dlp options are in `shared/src/backend/video/download-settings.ts`.

| User picks          | Streams chosen                                                        | File            |
| ------------------- | --------------------------------------------------------------------- | --------------- |
| Best quality        | Best video plus best audio, any codec. This is the default            | MP4 or MKV      |
| Choose a resolution | Best video at or below it, plus best audio                            | MP4 or MKV      |
| Plays anywhere      | H.264 video and AAC audio where YouTube offers them, usually to 1080p | MP4             |
| Audio only          | Best audio stream                                                     | Original format |
| Audio only (M4A)    | Best AAC audio stream                                                 | M4A             |
| Audio only (MP3)    | Best audio stream, converted at 320, 192 or 128 kbit/s                | MP3             |
| Audio only (Opus)   | Best audio stream, as it is or converted at 160 kbit/s                | OPUS            |
| Audio only (AAC)    | Best AAC audio stream, or the best one converted at 256 kbit/s        | M4A             |
| Audio only (FLAC)   | Best audio stream, as it is or converted                              | FLAC            |
| Audio only (WAV)    | Best audio stream, converted to 16 bits                               | WAV             |

- MP4 is the default format, and Settings can change that. Both formats hold the same
  streams, so some players cannot play the best quality in either.
- If the chosen resolution is missing, the nearest lower one is used, and the window says
  so before the download starts.
- FFprobe checks every finished file for the expected streams and for the length that the site states: at most 1
  second shorter or 2 seconds longer. If it does not fit, the file itself decides, because sites can be wrong (GM-525).
  `engines/look-inside.ts` then reads the separate streams to their end. The video is saved if nothing is cut off, there
  is no hole of more than 2 seconds, and picture and sound end together within 2 seconds. Saved shows the real length.
  - A file of less than half the stated length is still refused. It can be a sample of a video that has to be paid for.
  - A part that FFmpeg fetches by itself is always compared with the length that the user chose, or with the rest that the
    site states. FFmpeg ends such a file cleanly also when the connection was lost, so the file cannot prove that it is
    complete. If the site is wrong there, the whole video can still be saved.
  - If the site states no length, streams that are cut off are refused. A recording of a live stream is left alone.
  - A file that is shorter is saved only if its format says at the beginning how long it is, like MP4, MKV, WebM and FLAC.
    A piece of an Ogg, WAV or raw AAC file, or of an MP3 without a header, would look complete. A raw MPEG-TS file does
    not say it either, but there yt-dlp stops when a piece is missing.
- An MP3 is made from the finished and checked original, by `convert-sound.ts` beside that file. The
  original is deleted only after the MP3 was checked too. If the MP3 cannot be made, the original is
  saved instead, and the app says so. The other formats of the sound are made in the same way (GM-177).
- Opus, AAC and FLAC are not converted if the site sends the sound in that format. It is only put into
  the right kind of file then, and the page says so. WAV and FLAC are larger than the original but do
  not sound better, because nobody can bring back what the site has left out. The page says that too.
  Both keep the title, the channel, the date and the link, but have no place for chapters, and a WAV has
  none for a cover.
- Title, channel, date and the plain link of the video are written into the file, unless the user turns
  that off in Settings (GM-178). `file-details.ts` does it with FFmpeg, which only copies the picture
  and the sound. If it fails, the file is saved without them, and the app says so.
- The chapters of a video are written into every file type, unless the user turns that off in Settings
  (GM-180). The page shows how many there are. An MP4 keeps them as one more list of text beside the
  picture and the sound.
- The picture of the video becomes the cover of a sound file, whole or cut to a square, and of a video
  if the user wants that (GM-179). `cover.ts` turns it into a JPEG first. WebM has no place for one, so
  the original sound of YouTube stays without a cover when it is WebM.
- Qualities that are copy-protected are not offered.

## How it is built

Grabmux runs yt-dlp, Deno and FFmpeg as separate programs, so the download engine can be
replaced whenever YouTube changes.

- The stack is listed in `AGENTS.md`.
- yt-dlp and Deno are copied to the user's app-data folder, so updates need no
  administrator rights. FFmpeg and FFprobe stay with the app.
- Settings, queue, unfinished downloads, history and the small pictures of listed videos
  are in one SQLite database.

## Non-functional requirements

| Area           | Requirement                                                                                                                                                       |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Speed          | The window is usable within 3 seconds, except at the first start after installing. Details appear within 10 seconds at 20 Mbps, or 25 seconds on slow connections |
| Responsiveness | The window never freezes during a download or merge                                                                                                               |
| Reliability    | At least 95% of a 50-video test set downloads correctly on a home connection                                                                                      |
| Disk space     | Free space is checked before starting, for the streams and the merged file together                                                                               |
| Security       | Links never go through a shell. Engine updates come only from official releases and must match their checksum                                                     |
| Privacy        | Grabmux sends nothing about how you use it unless you say yes. No Grabmux account. History stays on the PC. The YouTube sign-in is optional, see `AGENTS.md`      |
| Cost           | Free to use, with no server to run                                                                                                                                |
| Recovery       | If a new engine fails its self-test, the previous version stays in use                                                                                            |

## Errors

Every failure shows a plain message, one next step and the log.

| Problem                                                                      | What Grabmux does                                                                                                                                                                                                                                     |
| ---------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| YouTube asks for proof that the user is not a bot                            | Stops, also the queue, and looks for an engine update. It never retries by itself. What it suggests is [below](#after-a-bot-check)                                                                                                                    |
| Private, removed, members-only, paid or blocked                              | Says which. The queue goes on with the next video                                                                                                                                                                                                     |
| Copy-protected (DRM)                                                         | Says that Grabmux does not save it, and never tries to                                                                                                                                                                                                |
| A video cannot be read after a change at YouTube                             | Offers the engine update, then tries once more                                                                                                                                                                                                        |
| The internet is lost                                                         | Retries 3 times with growing delays. Then the download waits in the queue and goes on by itself, see [below](#while-the-internet-is-gone)                                                                                                             |
| The site answers with an error of its own, or breaks off while others answer | Keeps the partial file and goes on with the next video. After three in a row it asks that site nothing more until the user starts the queue again                                                                                                     |
| The proxy does not answer or refuses the password                            | Says so, and names the place in Settings. It never tries without the proxy                                                                                                                                                                            |
| yt-dlp or FFmpeg hangs, or Android ends it                                   | Ends it after ten minutes without a word and without a growing file, longer if the files are large, and tries once more. After the second time it names the video as not saved, and the queue goes on. A recording of a live stream has its own rules |
| The drive is full or the folder cannot be used                               | Pauses, and asks for free space or another folder                                                                                                                                                                                                     |
| The merge or the check fails                                                 | Keeps both streams and offers to merge again without downloading                                                                                                                                                                                      |

Grabmux must never claim to avoid the bot check, because YouTube applies it on its own
servers.

### While the internet is gone

Since GM-287, a lost connection is no failure of a video:

- The download keeps its partial file and waits in the queue, also one that was started outside the queue. One notice
  says that the downloads wait. Nothing else is started.
- Grabmux looks at once whether the internet is there, then after 5, 10, 20, 30 and 60 seconds and after that once a minute. It
  also looks when the PC wakes up and when the phone app comes to the front. It asks GitHub for a tiny page, and YouTube
  only if GitHub does not answer.
- When the internet is back, the download goes on where it stopped. The user has to do nothing.
- If a video fails three times in a row although the internet is there, it counts as failed, and the next one follows.
- The device is kept awake for at most an hour for this. Then it may sleep.
- A live recording does not wait, because later the stream would be another one. What was recorded is kept.
- A bot check is something else. It still stops the queue, and nothing is tried again by itself.

### When Grabmux was stopped

Since GM-287, Grabmux says so when it did not end in the usual way while it was saving something, for example
after a power cut, a crash or because Android needed the memory:

- One notice says when it was stopped. "Continue all" goes on with the download, the queue and a recording that was
  cut off. Nothing starts before that. Videos that only waited in the queue stay there.
- Android 11 and later tell who ended the app. If it was the system, the notice has short steps for the maker
  of this phone and opens the settings for Grabmux. The steps follow
  [Don't kill my app](https://dontkillmyapp.com), read on 2026-12-27.
- A finished file that was not in the history yet is added to it, so it is not saved a second time.
- After Grabmux was closed in the usual way, there is no notice.

### Errors that nobody expected

Since GM-287, an error in Grabmux itself does not leave an empty window or close the app without a word:

- A page with an error is replaced by a calm one with "Open again", "Copy report" and the form for reports. Downloads
  go on behind it. On Windows, a window that crashed comes back by itself, up to three times within a minute.
- An error in the code behind the window on Windows asks once whether to open Grabmux again.
- The last 10 errors stay in a small file on the device: the time, the version, the kind of error and the places in the
  code, also those of Android's part of the app. Links, folders and everything in quotation marks are left out, and
  nothing is sent. "Downloads and errors" in Settings, under Help, copies them.
- The same place says how the last 100 downloads ended: saved, refused by the site, stopped by the connection or the
  device, or failed because of Grabmux. Only the kind of end is kept, nothing about the video, and it goes into the copied
  report. A reason that nobody has sorted counts as a fault of Grabmux.

### When the history and settings are damaged

Since GM-287, Grabmux checks the file with the history, the queue and the settings at each start:

- Once a week it makes a good copy beside it and keeps the newest two. "Clear history" clears the copies too. A single
  video that was taken off the list can stay in them for up to two weeks.
- If the file is damaged, empty or of another program, Grabmux asks whether to use the last good copy, with its date and
  its number of videos, or to start with empty lists. At most seven days are missing in a copy.
- The damaged file stays beside the new one as `grabmux-damaged.db` until the history is cleared. Saved videos are never touched.

### When a helper program is missing or damaged

Since GM-287, Grabmux looks before each video whether yt-dlp, Deno (QuickJS on the phone) and FFmpeg are still as it left
them. A missing or damaged yt-dlp or Deno is put back from the copy that came with the app, without a new start. If it
goes away in the middle of a video, that video is tried once more after the repair. What cannot be repaired is named,
like "The program ffmpeg is missing or was changed", with the likely reason.

### After a bot check

Nothing can prevent the check, so Grabmux makes it easier to deal with (GM-242), and keeps people calm
and their video safe (GM-249):

- The message says what the site asked for, that this often depends on the internet connection, and that it can
  pass after a while (GM-347).
- The main button is "Keep it and remind me later". The video waits in the queue, and Grabmux tells the
  user four hours later, or at 9 in the morning in place of the night. If the queue stopped, the button
  is "Remind me later". The site is asked nothing before the user presses "Try again". On Windows,
  Grabmux has to be open for the notification. Otherwise it comes at the next start, once.
- To try now, it names one step: another connection like the hotspot of a phone, with a word about
  mobile data. A VPN and the optional sign-in with a spare account are under "Other things to try".
  Lists have no sign-in there, because they are always read as a guest. It says that nothing of this is
  sure to help.
- For a day, Grabmux asks that site nothing more by itself, also after a restart. A link, a list or the
  queue shows when the check was and offers "Try again". The warning ends when the site answers, when
  the user presses that button, or when a sign-in is added.
- A download uses what was read of its video in the last hour, also when it goes on after a pause or a
  lost connection. If a download failed for another reason, its video is read again.
- No proxies, no disguise as another program and no automatic retries.

### Websites that nobody tested

yt-dlp knows many more sites than Grabmux, and can look for a video in pages that it does not know. Links of
those are tried too (GM-172):

- First a notice says that Grabmux was not tested with this site and that it may not work. Nothing is opened
  before the user presses "Try it". Each page has its own notice.
- Only a link that the user pastes, types or shares counts. Copied links, several links, text files and
  `grabmux://` addresses keep to the sites that Grabmux knows, because they need no press.
- "Try untested websites" in Settings, under "Internet", turns this off. It is on at first.
- Under "Which sites work" the names of these sites can be searched (GM-173). The website only has the tested ones,
  because its one field and one script are "Open in Grabmux".
- A page with several videos shows them like those of a post, at most the first 10, and says when there are more.
  If the page only shows a video of a site that Grabmux knows, that video is opened there.
- Copy-protected, private, members-only and paid videos stay refused. So do videos with an age limit, because
  there is no sign-in for these sites. Running streams are not recorded.
- What yt-dlp refuses, for example because a site is known for copies without permission, stays refused.
- Addresses at home and on this device are never opened, also when a page leads to one
  ([security.md](security.md#pages-of-untested-websites)). So FFmpeg does not fetch from these sites: for a part,
  the whole video is downloaded and then cut.
- Queue, history, names of files and a bot check work as for the other sites. The address of the site stands
  in the place of its name.

### Videos with an age limit

Some public videos are shown only to adults who are signed in (GM-206):

- Without a sign-in, the message explains the age limit and offers the optional sign-in with its
  warnings. With the sign-in of an account that may watch the video, Grabmux saves it.
- If the site still refuses, Grabmux says so and tries nothing else. yt-dlp would ask YouTube again as
  other players that do not check the age. Grabmux switches that off (`additions/age-limit.ts`).
- Videos that are private, for members only or paid stay refused, also with a sign-in.

## Legal limits and risks

YouTube's terms generally prohibit downloading without permission. A lawyer reviewed the
plan before the first public release (GM-053).

| Risk                            | Response                                                                                                                  |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| YouTube's terms and copyright   | Tell users to download only videos they own or have permission to save. Do not use YouTube's name or logo in the branding |
| Copy-protected video            | Never attempt it                                                                                                          |
| YouTube bans a signed-in user   | Offer the sign-in only after a bot check or an age limit, warn first and suggest a spare account                          |
| yt-dlp's licence                | The Windows program is GPLv3+. Run it as a separate program, include its licence and publish its source with each release |
| FFmpeg's licence                | Ship an LGPL build with its notice and the matching source                                                                |
| YouTube changes break downloads | Engine updates are separate from app releases (F9)                                                                        |

## Licence and code signing

Grabmux is GPL-3.0-or-later. [licences.md](licences.md) lists the duties for the programs it
comes with. The first public release, 1.3.0, is not signed, because SignPath accepts only
projects that are already released. Later releases stay unsigned too until the owner decides
otherwise (GM-054). [maintenance.md](maintenance.md) has SignPath's conditions.

### Videos that were saved before

- A list marks them and does not tick them. "New ones" ticks all others, and the user can still tick
  a saved one. The site and ID of the video decide, never the title.
- The mark says when the file was moved or deleted.
- They stay known after they were taken out of the history, until "Forget these videos" in Settings.
- A single link to a saved video shows where the file is, and it can be downloaded again.

### Searching and tidying the history

- With more than eight entries, the history has a search. It finds a title by parts of its words, without capital letters
  and accents. One site can be chosen if there are several, and the oldest or the largest files can come first.
- Each entry has the size of its file. The total is that of all files, or of those that were found.
- "Remove from list" and "Clear history" never delete a video. "Delete file" does, after a question with the title and
  the size. The entry leaves the list with the file, and Grabmux still knows that the video was saved.
- On Windows the file goes to the Recycle Bin. A drive without one keeps its file, and the app says so. Android deletes the
  file for good.
- Only the files of an entry can be deleted, never a folder. A file that is newer than the download is another one with the
  same name and stays. Files beside the video, such as subtitles, stay too.
- If a file was moved, is open in another program or belongs to another app, the message says so and the entry stays.
- Every way to give a saved video, sound, photo or status to somebody is behind one line of its menu, Send (GM-581): Share and Google Drive
  on the phone, the other device, and Copy link. If only one of them works, it stands in the menu itself. The rule for new lines is in
  [docs/design/README.md](design/README.md#the-menu-of-a-saved-video).
- Several can be chosen at once (F66). One question and one Undo then stand for all of them. How it works in both apps is in
  [docs/android/requirements.md](android/requirements.md#several-saved-videos-at-once-f66).

### Thousands of saved videos

- Saved and the statuses of WhatsApp go on by themselves, without a button (GM-312). They are as long as all videos from the
  beginning, so the scroll bar of Windows goes to any of them.
- Only the videos in view and those one screen above and below them are drawn. So thousands take no more memory than some.
- The total, "Clear history" and "Send to phone" or "Send to PC" are at the beginning of Saved, the last two behind three dots.
- A press on the open part, Saved or Downloading, goes to its beginning. On Windows the keys Home and End go to both ends.
- The page stays where it is after a video was watched and after another part was open. If the user went on to a video far
  away meanwhile, it goes to that one.
- Screen readers hear on Windows which one of how many a video is. On the phone the total is above the list.

### All apps on one page

Many people who have one app do not know the other one. "Apps" in Settings, App, shows what can be installed (GM-575).

- Grabmux for Android and Grabmux for Windows stand there, each with what it does and what it needs. The one that is open is marked,
  with its version.
- Windows shows a code for the camera of a phone. The phone cannot install a program for Windows, so it hands the address to the Share
  menu. Both show the address `grabmux.app/download` and copy it.
- Terminal and AI apps stand below the Windows app, because they come with it. Windows opens their lines in Settings, and the phone
  opens their guides on the website.
- Nothing is downloaded there, and nothing is counted. Without internet the page looks the same.

### Back up and restore

"Back up and restore" in Settings, Lists, copies the list and every saved video, sound and picture into a folder that the user
chooses, and brings them back from there (GM-574). On the phone it hands them to the app of Google Drive or another app. What is
different there is in [docs/android/requirements.md](android/requirements.md#back-up-and-restore-f70). This is how Windows does it, and
what a restore does is the same in both.

- The folder is "Grabmux backup" in the one that was chosen. Files keep their place in the save folder, and the list is
  `Grabmux backup.json`. It is the same kind of file as a copy for another device, so a version of Grabmux without this function can open it.
- Only files that are not there yet are copied. A renamed video is found again by its size and its entry. Nothing in the folder is
  deleted or replaced except the list, and a list that Grabmux cannot read stays too.
- A file has an unfinished name (`.grabmux-`, eight characters, `.part`) until all of it is there. The list is written before the first file and
  after the last one, so a backup that ended early can be brought back as far as it got. "Back up now" goes on.
- While files are copied, the close button asks as it does for a download, and a new version of Grabmux is not installed.
- The save folder and the backup cannot lie in each other.
- Before a restore, Grabmux says when the backup was made, how many videos are here already, how many are copied, and how many have
  no file. Nothing here is deleted or replaced. A second time copies nothing.
- An entry whose file was deleted gets it back. Other files with the same name stay, and the restored one gets a number.
- Every video of the list comes into Saved, also after a stop. One without its file can be downloaded again.
- Settings, sign-ins, logs, separate subtitle files and the texts of videos (what is said, and the words below) are not restored. "Move to
  another device" adds the settings and texts of a copy.
- Too little room is found before the first file. If the drive fills up later, what was copied stays.
- Grabmux says "copied", because it cannot know whether a cloud has the files already.

### A folder in Google Drive

This is about the Windows app. The phone hands files to the app of Drive.

Drive for Windows is a folder of the PC or a drive with its own letter. Grabmux can save and back up there (GM-574). It uses this
folder like any other one, needs no sign-in for it and sends nothing itself.

- "Use Google Drive" stands beside "Change folder" and in "Back up and restore", and only where Drive was found. A press chooses the
  folder "Grabmux" or "Grabmux backup" in "My Drive". Nothing is chosen by itself.
- Drive copies whatever lies in its folder. So Grabmux works on this PC, and only finished files get into Drive. Unfinished files that
  an older version left there are taken to this PC when the download goes on.
- On another drive the file has an unfinished name until all of it is there. Grabmux keeps it open for itself meanwhile, and gives it its
  real name at the end. What a crash leaves there is deleted at the next start.
- The letter of Drive takes no file over 4 GB, and Settings says so. A folder of the PC that Drive copies takes larger ones.
- The free space is checked on this PC for the work, and on Drive's letter for the finished file.
- If Drive is not running at the end of a download, or has no room, everything stays on this PC. The next try needs no new
  download, except for a part that was downloaded alone. A recording can then be saved into another folder too.
- Grabmux cannot see when Drive has copied a file to the account. It says so, and never claims that a file is there.
- If the save folder is in Drive too, the text says that a backup there keeps every file twice.
- A "My Drive" with a name in another language is not offered, but can be chosen with "Change folder".

### Moving to another device

- "Save a copy" in Settings writes one file with the settings, the presets, the history and what is known of videos that were
  taken out of it. The user chooses where it goes. "Open a copy" adds it on another PC or phone, also from Windows to
  Android and back.
- Sign-ins, logs, pictures, the queue, unfinished downloads and kept lists are not in the file. The text beside the
  button says that the videos themselves, sign-ins and logs are left out.
- Before anything changes, Grabmux says when the copy was made, on which system, and how many videos are new. The user chooses the
  settings, the history or both.
- The settings of the copy replace those of the device. The save folder stays, and so does whether the notices were read. Presets
  with the same name are replaced, and the others are added, up to 20.
- A video that both devices have is added once. An entry of the copy opens its file if that lies at the same place in the save
  folder and has the size that the copy says. Otherwise it is shown as missing. Grabmux never deletes the file of such an entry.
- A file that is damaged, too large, not from Grabmux or from a newer version is refused with the reason, and nothing changes.

### Working with the mouse on Windows

- The back button of a mouse and Alt with the left arrow go one step back, as the Back button in view or Escape does (GM-314):
  from a menu, a step in a panel, a panel or a question, from the pages of Settings to where the user was, and from a video to
  Saved. On the first page they do nothing. Words that were typed into a form and not saved keep it open, and the field with
  them gets the keyboard.
- A link that is dragged from a browser can be dropped anywhere in the window, also above a panel, and the window says so. It
  is checked like a pasted one and opens the panel of its video. It never starts a download. Several links open the list for
  several.
- Marked words are taken only if there is a link in them. Before they are dropped, Windows does not say what is in them, so
  the window offers nothing. Words above a field go into the field.
- The phone has the back gesture and the share menu for this.

### Links from a text file

- Settings, App opens a text file with one link on each line. On the PC it can also be dropped on the window. On Android another
  app can share it to Grabmux. Empty lines and lines that begin with `#` are skipped.
- Before anything is added, Grabmux says how many links are new, saved before, in the queue already, repeated, or
  cannot be used, and why. Videos that were saved before are left out, unless the user wants them again.
- The links go to the queue as one group with the name of the file, up to 1,000 at once. With more, the same file is opened again,
  because what waits already is left out then.
- A link of a playlist, a channel or a story is refused there. It has to be pasted on its own, as in a pasted list.
- "Save the queue" and "Save the history" write such a file, with the title above each link. A text of more than 1 MB, a
  picture, or a document of a word processor is refused with the reason.

### Lists that the user follows

- "Follow this channel", or playlist, profile or collection, puts a playlist or a part of a channel on Downloading, under
  "Following", with its quality and the name of its folder inside the save folder. What the list has at that moment does
  not count as new.
- The choice opens at once: look only when the user asks, which is chosen at first, once a day or once a week. "Follow"
  is then the third press (GM-336).
- "Following" is always there, also with nothing in it, and says how to begin.
- "Look for new videos" asks YouTube for one list or for all, one after the other. Grabmux never looks
  by itself, unless the user wants that for a list. More requests make a block more likely.
- What was found is shown with ticks and without asking again. Nothing is saved without a press. A new
  video counts as new until it is saved, goes to the queue or is left out with "Do not show these
  again".
- A channel has its newest videos first, so the look ends after five known ones in a row. A playlist
  can get a new video at any place, so it is read to its end.
- A list that YouTube does not show any more is marked, and stays until the user removes it.
- A bot check, a lost connection or a full drive ends the look, and the user can go on from there. A
  list that has another problem is marked, and the look goes on with the next one.
- Changing or removing a list touches no files.

### New videos that are saved by themselves

- Each followed list has the choice "Save new videos by itself", with "Only when I ask" at first. Grabmux otherwise looks once
  a day or once a week at the chosen time, and "Look for new videos" looks at once. The quality and the folder are those of
  the list.
- Choosing a time makes one look, which finds out what is old. Only what comes after that is saved by itself.
- With more than 10 new videos at once, nothing is saved. Grabmux tells the user, and does not look into this list again until they
  were saved or left out.
- All followed lists together save at most 30 videos and 20 GB a day. What does not fit any more waits in the queue
  for the user, or is found again the next day.
- An optional sign-in is never used for this, so only videos that everyone can see are saved.
- The new videos go through the queue, so its rules for the connection, the free space, the speed and the time of its
  start count.
- After a bot check, Grabmux stops looking on that site, says so, and never tries again by itself. It goes on after
  the user has checked one of its lists and the site has answered.
- Without a connection that may be used, it looks again after an hour. A list that cannot be read has to wait for its
  next time.
- On Windows, Grabmux has to be open, also with a hidden window. A look that was missed is made up for once, when
  Grabmux is opened. It does not keep the PC awake for this.
- One notification says how many new videos were saved. Pausing keeps the place in the list, so what came meanwhile
  is saved later. Nothing is deleted because it is gone from the list.

### Favourites

- The heart on a video, a photo or the large view of what is heard marks it, and again takes the mark back. A filled heart means
  that it is a favourite. The video goes on meanwhile.
- Favourites is a collection that Grabmux brings along. It stands first in the line above the saved videos as soon as there is
  one, and works like the others: with the search, while watching and while listening. It cannot be renamed, moved or removed.
- Someone can have a collection of their own with this name already. That one stays as it is, and the other one is then called
  "Favourites (heart)".
- Taking the mark back deletes nothing. While the favourites are watched, the video stays in view until the user goes on.
- The copy for another device has the favourites. An older version of Grabmux reads such a copy without them.

### Listening to saved sound

- A press on a saved sound file plays it in Grabmux. A line at the bottom has its title, pause and close. A press on it opens
  the large view with the cover, the position, back and forward by 15 seconds, the speed and the ones before and after.
- "Listen only" in the menu of a saved video and in the options while watching plays it without its picture. While watching, it
  goes on from the same moment.
- All saved sound plays one after the other in the order of the page Saved, or with Shuffle. While a collection is open, only
  what is in it plays, with the sound of its videos. A video outside a collection is heard alone.
- It goes on in other apps, with the window hidden and with the screen of the phone off. The lock screen, headphones and the
  media keys of a keyboard control it.
- Grabmux remembers the place in a recording of 10 minutes or more, every 15 seconds and when it is paused. In the first and
  last 30 seconds there is nothing to remember. The place stays on this device and is not in the copy for another one. Grabmux
  does not record what was heard, when or how often.
- It pauses by itself after 15, 30 or 60 minutes, or when the one that plays ends.
- It pauses when headphones are pulled out, and when a saved video is watched. On Android it also pauses for a call and for
  another app that plays something, and goes on after the call. Windows tells no app about calls or other players. It makes
  other programs quieter during a call itself, as its sound settings say.
- Downloads go on meanwhile. The sounds of Grabmux are left out while something is heard, and its messages come without one.
- A file that is gone or cannot be played is left out, and the large view says so. If the user has pressed exactly this one, it
  opens in another app.

### Sending between the phone and the PC

- "Send to phone" on Windows and "Send to PC" on the phone stand behind the three dots at the beginning of Saved, and behind Send in the menu of each saved video. Up to
  100 videos go together, and both devices can send at the same time. "Only receive" sends nothing.
- The videos go straight from one device to the other in the home network. No server and no account is involved, and no
  other video of the user is offered.
- The PC shows a code, and the camera app of the phone opens it in Grabmux. So Grabmux needs no permission for the camera.
- The phone asks before it connects to a PC that it does not know, because any website can open such an address.
- The first time, both devices show the same six digits, and both users have to say that they are the same. After that the two
  know each other, and the phone finds the PC without the code while sending is open on both.
- Whoever gets videos sees their names and sizes first, and nothing is saved without a yes.
- It shows the progress and can be stopped. After a lost connection it goes on where it was. At the end the checksum of each
  file has to be the same on both sides. If not, nothing is saved.
- With a video come its picture and its entry in the history, and every video, sound or picture that this entry has.
  Separate files with subtitles or a description stay where they are.
- What arrives goes into the save folder and never replaces a file.
- Settings, Lists (on the phone: App) shows the paired devices and can remove each one.
- If the other device does not answer, one sentence names what may be the reason: another network, a guest network, or the
  firewall of Windows.

## Acceptance tests

They run on clean PCs, with videos the owner may download. No text may say that Grabmux works
on Windows 10 until these tests have passed there.

Version 1.0:

1. A 4K video saves at 2160p with sound, confirmed by FFprobe.
2. A 1080p choice saves at 1080p.
3. "Plays anywhere" makes an MP4 that opens in the default Windows player.
4. A vertical Short saves at its full resolution.
5. A private video shows the right message and leaves no files behind.
6. Cancelling stops within 2 seconds.
7. A deliberately broken engine update rolls back.
8. The 50-video test reaches 95%.

Version 1.1 adds:

9. An upgrade from 1.0 keeps the settings.
10. The queue goes on after a failure.
11. A download continues after Grabmux was ended by force.
12. Subtitles save beside the video and inside it.
13. History lists the saved videos, and clearing it deletes none.

## Changes since the first document

| First document                              | Now                                                                        | Decided in     |
| ------------------------------------------- | -------------------------------------------------------------------------- | -------------- |
| Settings and history in one JSON file       | A SQLite database, which also holds the queue and unfinished downloads     | GM-015         |
| No account or cookies                       | An optional YouTube sign-in after a bot check. The owner approved it       | GM-059         |
| Details within 10 seconds                   | The same at 20 Mbps, and 25 seconds on slow connections. Owner approved    | GM-037         |
| Every start within 3 seconds                | The first start after installing may take longer. Owner approved           | GM-044         |
| Copy-protected videos show "not supported"  | They show "This video is copy-protected"                                   | GM-060         |
| Queue and resume in version 1               | In version 1.1. Audio only stayed in version 1.0                           | GM-026, GM-045 |
| Updates only for the download engine        | Grabmux also finds new versions of itself and asks before installing       | GM-042         |
| Open: will the source be open?              | Yes, GPL-3.0-or-later                                                      | GM-002         |
| Best quality and resolutions only as MKV    | The user chooses MP4 or MKV, and MP4 is the default. The owner asked       | GM-062         |
| Windows 10 and 11                           | Windows 11 only, until Windows 10 has been tested. Owner approved          | GM-056         |
| A desktop app only                          | Also opens a video from a link such as `grabmux://video/<video ID>`        | GM-072         |
| YouTube only, and nothing is ever converted | More sites, lists, live streams and conversion on request. The owner asked | GM-135         |
| Pages for download, queue and history       | One page with what is saved now, next and before. The owner chose it       | GM-139         |
| No mobile version                           | An Android app with the same functions. The owner asked                    | GM-089         |

The name Grabmux stays (GM-052), and version 1.3.0 was published after a legal review (GM-053,
GM-056). The installer stays unsigned for now (GM-054).
