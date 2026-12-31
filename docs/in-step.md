# The five faces of Grabmux in step

Made for GM-281. Grabmux has a Windows app, a phone app, a command for the terminal, a server for AI apps and a website.
In step does not mean the same everywhere. Each one offers what makes sense there, and this page says why something is missing.

The two apps are described by the code on this branch, and the website by what it says once a version with the function is
published. `shared/tests/in-step.test.ts` reads this page. It fails when an action of the apps, a setting, an option of
the terminal, a tool for AI apps or a part of the website is not in it.

## What each one offers

"from Settings" means that it does what the user has chosen in the app, and cannot change it. A ticket stands where something
is not there yet.

| Number      | Function                                          | Windows | Phone  | Terminal               | AI apps                        | Website |
| ----------- | ------------------------------------------------- | ------- | ------ | ---------------------- | ------------------------------ | ------- |
| F1, F2      | Paste a link and see what it leads to             | yes     | yes    | yes                    | yes                            | yes     |
| F22         | Open a link from another program                  | yes     | yes    | is given the link      | is given the link              | yes     |
| F24         | Use a copied link                                 | yes     | yes    | no (a)                 | no (b)                         | yes     |
| F18, F41    | Several links, also from a text file              | yes     | yes    | from a text file       | no (b)                         | yes     |
| F33         | Search YouTube                                    | yes     | yes    | no (a)                 | yes, 10 videos                 | yes     |
| F3, F4, F12 | Quality, plays anywhere, only the sound           | yes     | yes    | yes                    | a resolution or only the sound | yes     |
| F27         | Say when YouTube offers only a low quality        | yes     | yes    | yes                    | yes                            | yes     |
| F20, F28    | File types, also with conversion                  | yes     | yes    | yes                    | from Settings                  | yes     |
| F36         | Language of the sound, kind of picture, file size | yes     | yes    | from Settings          | from Settings                  | yes     |
| F41         | Presets                                           | yes     | yes    | yes                    | yes                            | yes     |
| F5, F6      | Save, see the progress and check the file         | yes     | yes    | yes                    | yes                            | yes     |
| F7          | Cancel, and keep or delete the unfinished files   | yes     | yes    | yes, deletes them      | yes, deletes them              | yes     |
| F8          | The save folder                                   | yes     | yes    | yes                    | from Settings                  | yes     |
| F23         | Save without waiting for the details              | yes     | yes    | yes                    | yes                            | yes     |
| F10, F19    | The queue: start, stop, order, try again          | yes     | yes    | takes its turn         | takes its turn                 | yes     |
| F46         | Change what waits, and undo                       | yes     | yes    | no (a)                 | no (b)                         | yes     |
| F67         | Drag waiting videos into another order            | yes     | yes    | no (a)                 | no (b)                         | yes     |
| F41         | Start the queue at a chosen time                  | yes     | yes    | no (a)                 | no (b)                         | yes     |
| F11         | Go on after an interruption                       | yes     | yes    | the same command again | the same video again           | yes     |
| F13, F35    | Subtitles, also without the video                 | yes     | yes    | from Settings          | from Settings                  | yes     |
| F32         | Playlists, channels, posts and profiles           | yes     | yes    | no (a)                 | the first 30 videos            | yes     |
| F32         | Follow a list and look for new videos             | yes     | yes    | no (a)                 | no (b)                         | yes     |
| F53         | Save the new videos of a followed list by itself  | yes     | yes    | no (a)                 | no (b)                         | yes     |
| F38         | A part of a video, clips and chapters             | yes     | yes    | no (a)                 | no (b)                         | yes     |
| F38         | Sponsor parts                                     | yes     | yes    | from Settings          | from Settings                  | yes     |
| F39         | Record a stream, also a planned one               | yes     | yes    | no (a)                 | no (b)                         | yes     |
| F29, F37    | Details, chapters, cover and description          | yes     | yes    | from Settings          | from Settings                  | yes     |
| F34         | Names, folders and dates of files                 | yes     | yes    | from Settings          | from Settings                  | yes     |
| F14, F42    | Saved videos: open, search, remove, delete        | yes     | yes    | shown in Saved         | shown in Saved                 | yes     |
| F45         | Say what was saved before                         | yes     | yes    | no (a)                 | no (b)                         | yes     |
| F47         | Failed downloads with their reason and log        | yes     | yes    | yes, the reason        | yes, the reason                | yes     |
| F50         | Watch saved videos, see photos                    | yes     | yes    | no (a)                 | single pictures                | yes     |
| F42         | Move to another device                            | yes     | yes    | no (a)                 | no (b)                         | yes     |
| F54         | Send between phone and PC                         | yes     | yes    | no (a)                 | no (b)                         | yes     |
| F55         | Read the text of a video                          | yes     | yes    | yes                    | yes                            | yes     |
| F68         | Search in what is said in saved videos            | yes     | yes    | yes                    | yes                            | yes     |
| F56         | Sort saved videos into collections                | yes     | yes    | no (a)                 | no (b)                         | yes     |
| F57         | Listen to saved sound, also with the screen off   | yes     | yes    | no (a)                 | no (b)                         | yes     |
| F58         | A name of its own for a video                     | yes     | yes    | yes, before saving     | no (b)                         | yes     |
| F60         | Mark favourites                                   | yes     | yes    | no (a)                 | no (b)                         | yes     |
| F66         | Several saved videos at once                      | yes     | yes    | no (a)                 | no (b)                         | yes     |
| F25         | Only on Wi-Fi or without a data limit             | yes     | yes    | from Settings          | from Settings                  | yes     |
| F40         | Speed limit, several pieces, proxy, IPv4          | yes     | yes    | from Settings          | from Settings                  | yes     |
| F30         | Websites that nobody tested                       | yes     | yes    | yes                    | no (b)                         | yes     |
| F31         | An optional sign-in for a site                    | yes     | yes    | from Settings          | from Settings                  | yes     |
| F31         | After a bot check: ask again, or be reminded      | yes     | yes    | no (a)                 | no (b)                         | yes     |
| F9, F26     | Updates of Grabmux and of the engine              | yes     | yes    | no (a)                 | no (b)                         | yes     |
| F63         | Renew the engine without asking                   | yes     | yes    | from Settings          | from Settings                  | yes     |
| F64         | Show subtitles while watching                     | yes     | yes    | no (a)                 | no (b)                         | yes     |
| F65         | Go on where a long video was stopped              | yes     | yes    | no (a)                 | no (b)                         | yes     |
| F15         | Light and dark theme                              | yes     | yes    | no (e)                 | no (e)                         | yes     |
| F15         | Everything larger or smaller                      | yes     | no (m) | no (e)                 | no (e)                         | yes     |
| F15         | Colors of the wallpaper                           | no (l)  | yes    | no (e)                 | no (e)                         | yes     |
| F17         | Notifications and sounds                          | yes     | yes    | no (f)                 | no (f)                         | yes     |
| F17         | Progress in the status bar                        | no (k)  | yes    | no (f)                 | no (f)                         | yes     |
| F16, F51    | Keep working in the background                    | yes     | yes    | ends by itself         | ends by itself                 | yes     |
| F44         | Which sites work, and a fault for everyone        | yes     | yes    | no (a)                 | no (b)                         | yes     |
| F21         | Report a problem                                  | yes     | yes    | no (a)                 | no (b)                         | yes     |
| F61         | What Grabmux can do, short hints, what is new     | yes     | yes    | no (i)                 | no (i)                         | yes     |
| F62         | Send Grabmux to a friend                          | yes     | yes    | no (j)                 | no (j)                         | yes     |
| -           | Help, About and licences                          | yes     | yes    | yes, the help          | no (b)                         | yes     |
| F43         | WhatsApp statuses                                 | no (g)  | yes    | no (g)                 | no (g)                         | yes     |
| F59         | Three pages from the icon of the app              | no (h)  | yes    | no (h)                 | no (h)                         | yes     |
| F48         | The command for the terminal                      | yes     | no (c) | yes                    | use the same program           | yes     |
| F49         | AI apps                                           | yes     | no (c) | starts the server      | yes                            | yes     |

## Why something is missing

- **(a)** One command saves one video, or the videos of a text file one after the other (GM-333), and ends. If it fails, it prints the reason and asks nobody to report it, so it names no form. A choice among several videos, or something to look at, needs the window. Lists do not follow for now, because one short line could then send hundreds of requests.
- **(b)** An AI app reads text that strangers wrote, so it gets only what is needed to find a video and to save
  it (GM-269, GM-333). One call saves one video, so it can read a list and never save one. It is never told to report something, so it names no form either. A name for the file could come from such a text too (GM-334). It cannot change or delete anything, or choose a website that nobody tested.
- **(c)** Phones have no terminal of this kind, and an AI app cannot start a program there.
- **(e)** They show no colours of their own.
- **(f)** The command and the AI app say themselves what became of the video.
- **(g)** WhatsApp on a PC keeps statuses where no other program can read them. So the filters
  above them (GM-326) and opening one with a tap (GM-327) are on the phone only too.
- **(h)** The icon beside the clock of Windows has a menu already. A command and an AI app have no icon.
- **(i)** The command names its options with `--help`, and an AI app reads what its tools do. A hint would only be in the
  way of a script, and a text for the user has no place in an answer to an AI app.
- **(j)** It is about Grabmux and not about a video. Whoever uses the command or an AI app has the app too, where the line is.
- **(k)** Windows shows the progress on the button of Grabmux in the taskbar. The line is red after a failure until Grabmux is
  in front, and yellow while a queue is paused. On the phone the notification says all of this.
- **(l)** Android makes about sixty colours from the wallpaper, dark ones and bright ones, and gives them to every app. Windows gives
  one accent colour, which says nothing about grounds and text.
- **(m)** On a phone, the size of words is set in Android for all apps, and Grabmux follows it. More contrast is set there too.

A swipe between Saved, Statuses and Downloading (GM-303) and a swipe back from the pages above them (GM-304) are on the
phone only, and so is a pull down that closes a panel (GM-305). The same holds for the line of the player, which is pulled up
and swiped to the side (GM-313): on Windows the player opens as a panel at the side, where a pull has no meaning, and the
keyboard has its keys. On Windows only are the back button of a mouse, a link dropped on the window and a video on the whole
screen (GM-314): a phone has the back gesture and Share in other apps, and a video there already fills the screen. All of
these are another way to something that every app has, so they
have no line above. Windows has the parts in its title bar on every page, and the keyboard for them and for the panels.

## The same everywhere

- **Settings, history and queue:** there is one Grabmux and one database on a device. The terminal and AI apps hand their
  videos to its queue (`desktop/src/main/outside/`), so they show up in Saved.
- **Rules:** public videos only, the notice about permission first, and nothing more is asked after a bot check. Everyone uses
  the same code for this in `shared/src/backend/`.
- **Words:** qualities, problems and names of sites come from `shared/src/`. The website takes them from there too.

## Names in the code

A new action, setting, option or tool needs a place here.

| Function                                         | Names                                                                                                                                                              |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Paste a link and see what it leads to            | `readDetails`, `getPicture`, `--info`, `read_video`                                                                                                                |
| Open a link from another program                 | `takeLink`, `onLinkWaiting`, `onOpenPage`, `sharePanel`                                                                                                            |
| Use a copied link                                | `readClipboard`, `takeCopiedLink`, `copiedLinks`                                                                                                                   |
| Several links, also from a text file             | `addLinksToQueue`, `openLinkFile`, `takeLinkFile`, `saveLinks`, `--file`                                                                                           |
| Search YouTube                                   | `search`, `stopSearch`, `search_videos`                                                                                                                            |
| Quality, plays anywhere, only the sound          | `defaultQuality`, `--quality`, `--sound`                                                                                                                           |
| File types, also with conversion                 | `defaultContainer`, `--sound-format`                                                                                                                               |
| Presets                                          | `presets`, `defaultPreset`, `--preset`                                                                                                                             |
| Save, see the progress and check the file        | `startDownload`, `onDownloadEvent`, `openDownload`, `noticeRead`, `storyNoticeRead`, `--json`, `--timeout`, `save_video`, `saving_progress`                        |
| Cancel, and keep or delete the unfinished files  | `cancelDownload`, `deleteFiles`, `stop_saving`                                                                                                                     |
| The save folder                                  | `saveFolder`, `chooseSaveFolder`, `resetSaveFolder`, `checkSpace`, `--folder`                                                                                      |
| Save without waiting for the details             | `saveLink`                                                                                                                                                         |
| The queue: start, stop, order, try again         | `getQueue`, `onQueueChange`, `addToQueue`, `addPostToQueue`, `startQueue`, `moveInQueue`, `changeGroup`, `removeFromQueue`, `retryInQueue`, `cancelInQueue`        |
| Change what waits, and undo                      | `getQueuedVideo`, `changeInQueue`, `restoreQueue`, `restoreHistory`, `forgetRemoved`                                                                               |
| Start the queue at a chosen time                 | `scheduleQueue`                                                                                                                                                    |
| Go on after an interruption                      | `getUnfinished`, `deleteUnfinished`, `mergeAgain`, `endCutOff`                                                                                                     |
| Subtitles, also without the video                | `subtitleLanguages`, `subtitleFormat`, `embedSubtitles`                                                                                                            |
| Playlists, channels, posts and profiles          | `openList`, `channelTabs`, `moreOfList`, `readListVideo`, `closeList`, `addListToQueue`, `list_videos`                                                             |
| Follow a list and look for new videos            | `getKeptLists`, `keepList`, `changeKeptList`, `removeKeptList`, `lookForNew`, `stopLooking`, `showNew`, `skipNew`                                                  |
| Save the new videos of a followed list by itself | `pauseKeptList`                                                                                                                                                    |
| Sponsor parts                                    | `findSponsors`, `sponsorParts`, `sponsorKinds`, `sponsorNoticeRead`                                                                                                |
| Record a stream, also a planned one              | `finishRecording`, `saveRecording`, `waitForPlanned`, `removePlanned`                                                                                              |
| Details, chapters, cover and description         | `fileDetails`, `chapters`, `soundCover`, `videoCover`                                                                                                              |
| Names, folders and dates of files                | `fileName`, `idInName`, `fileDate`, `siteFolders`, `channelFolders`, `listFolders`, `shortAlbumNames`                                                              |
| Saved videos: open, search, remove, delete       | `getHistory`, `openFromHistory`, `removeFromHistory`, `deleteSavedFiles`, `clearHistory`                                                                           |
| Several saved videos at once                     | `openSeveral`                                                                                                                                                      |
| Say what was saved before                        | `getRemembered`, `openRemembered`, `clearRemembered`                                                                                                               |
| Failed downloads with their reason and log       | `getFailed`, `removeFailed`, `retryFailed`, `showLog`                                                                                                              |
| Move to another device                           | `saveBackup`, `openBackup`, `addBackupVideos`                                                                                                                      |
| Send between phone and PC                        | `openSending`, `answerSending`, `closeSending`, `onSending`, `getDevices`, `forgetDevice`                                                                          |
| Read the text of a video                         | `getText`, `stopText`, `copyText`, `saveText`, `--text`, `--language`, `read_text`                                                                                 |
| Search in what is said in saved videos           | `keepTexts`, `findInTexts`, `getKeptTexts`, `addTexts`, `stopTexts`, `deleteTexts`, `--find`, `search_saved`                                                       |
| Sort saved videos into collections               | `getCollections`, `changeCollections`                                                                                                                              |
| Show subtitles while watching                    | `getSavedSubtitles`, `getSubtitleLines`, `showSubtitles`, `watchLanguage`, `subtitleSize`                                                                          |
| Watch saved videos, see photos                   | `look_at_saved`                                                                                                                                                    |
| Go on where a long video was stopped             | `keepPlace`                                                                                                                                                        |
| A name of its own for a video                    | `fileNameOf`, `renameSaved`, `--name`                                                                                                                              |
| Only on Wi-Fi or without a data limit            | `onlyFreeConnection`, `allowData`                                                                                                                                  |
| Speed limit, several pieces, proxy, IPv4         | `speedLimit`, `severalPieces`, `proxy`, `onlyIPv4`, `liftSpeedLimit`, `getProxy`, `saveProxy`, `deleteProxy`, `testConnection`                                     |
| Websites that nobody tested                      | `untestedSites`, `--untested-site`                                                                                                                                 |
| An optional sign-in for a site                   | `getSession`, `addSession`, `deleteSignInFile`, `deleteSession`, `openExtension`                                                                                   |
| After a bot check: ask again, or be reminded     | `forgetBotCheck`, `remindOfQueue`                                                                                                                                  |
| Updates of Grabmux and of the engine             | `getAppUpdate`, `checkAppUpdate`, `downloadAppUpdate`, `installAppUpdate`, `getEngines`, `checkEngines`, `installEngines`, `usePreviousEngine`, `useEngineChannel` |
| Renew the engine without asking                  | `renewsItself`, `renewalOffered`                                                                                                                                   |
| Colors of the wallpaper                          | `wallpaperColours`                                                                                                                                                 |
| Light and dark theme                             | `theme`                                                                                                                                                            |
| Everything larger or smaller                     | `windowZoom`                                                                                                                                                       |
| Notifications and sounds                         | `notifications`, `sounds`, `onSound`                                                                                                                               |
| Progress in the status bar                       | `statusBar`                                                                                                                                                        |
| Keep working in the background                   | `hiddenNoticeRead`, `whenClosed`                                                                                                                                   |
| Which sites work, and a fault for everyone       | `getOutage`, `closeOutage`                                                                                                                                         |
| Report a problem                                 | `openFeedback`, `openReport`, `noteCrash`, `getHealth`, `copyCrashes`                                                                                              |
| What Grabmux can do, short hints, what is new    | `getHint`, `noteForHints`, `hintShown`, `endHint`, `getNews`, `newsSeen`                                                                                           |
| Send Grabmux to a friend                         | `copyForFriend`                                                                                                                                                    |
| Help, About and licences                         | `getAbout`, `openLicence`, `openWebsite`, `copyLink`, `getSettings`, `setSettings`, `--help`, `--version`                                                          |
| The command for the terminal                     | `getTerminalSetup`, `copyTerminalLine`                                                                                                                             |
| AI apps                                          | `aiApps`, `getAiSetup`, `copyAiSetup`, `aiSavedVideos`, `showAiFile`, `getAiActivity`, `stopAiSaves`                                                               |

## What the website names

The words are those of the website: a guide in the docs (`website/src/content/guides`), or a line under "What it saves" on the first page.
`website/src/lib/functions.ts` hides a guide until a published version has its function, so a guide can be here before its function. "planned" with a ticket means that the apps do not have it yet, and only a build that shows everything has the guide.

| Where      | Name                        | Function                                          |
| ---------- | --------------------------- | ------------------------------------------------- |
| Docs       | docs                        | Paste a link and see what it leads to             |
| Docs       | install-on-windows          | Updates of Grabmux and of the engine              |
| Docs       | microsoft-store             | planned: GM-340                                   |
| Docs       | install-with-winget         | planned: GM-219                                   |
| Docs       | install-on-android          | Updates of Grabmux and of the engine              |
| Docs       | share-to-grabmux            | Open a link from another program                  |
| Docs       | pc-and-phone                | Send between phone and PC                         |
| Docs       | app-or-website              | Save, see the progress and check the file         |
| Docs       | keep-it-up-to-date          | Updates of Grabmux and of the engine              |
| Docs       | what-grabmux-can-do         | What Grabmux can do, short hints, what is new     |
| Docs       | touches-and-keys            | Help, About and licences                          |
| Docs       | change-the-look             | Light and dark theme                              |
| Docs       | quality-and-format          | Quality, plays anywhere, only the sound           |
| Docs       | only-the-sound              | Quality, plays anywhere, only the sound           |
| Docs       | playlists-and-channels      | Playlists, channels, posts and profiles           |
| Docs       | follow-a-channel            | Save the new videos of a followed list by itself  |
| Docs       | part-of-a-video             | A part of a video, clips and chapters             |
| Docs       | one-file-per-chapter        | A part of a video, clips and chapters             |
| Docs       | live-streams                | Record a stream, also a planned one               |
| Docs       | subtitles                   | Subtitles, also without the video                 |
| Docs       | language-of-the-sound       | Language of the sound, kind of picture, file size |
| Docs       | whatsapp-statuses           | WhatsApp statuses                                 |
| Docs       | instagram-stories           | Save, see the progress and check the file         |
| Docs       | tiktok-and-snapchat-stories | planned: GM-325                                   |
| Docs       | photos-of-posts             | planned: GM-330                                   |
| Docs       | search-youtube              | Search YouTube                                    |
| Docs       | save-your-choices           | Presets                                           |
| Docs       | sponsor-parts               | Sponsor parts                                     |
| Docs       | keep-a-file-small           | Language of the sound, kind of picture, file size |
| Docs       | extra-files                 | Details, chapters, cover and description          |
| Docs       | names-and-folders           | Names, folders and dates of files                 |
| Docs       | untested-sites              | Websites that nobody tested                       |
| Docs       | sign-in-to-a-site           | An optional sign-in for a site                    |
| Docs       | videos-you-may-save         | Save, see the progress and check the file         |
| Docs       | when-a-site-changes         | Which sites work, and a fault for everyone        |
| Docs       | save-several-videos         | The queue: start, stop, order, try again          |
| Docs       | change-the-queue            | Change what waits, and undo                       |
| Docs       | links-from-a-text-file      | Several links, also from a text file              |
| Docs       | start-later                 | Start the queue at a chosen time                  |
| Docs       | continue-a-download         | Go on after an interruption                       |
| Docs       | free-space                  | Cancel, and keep or delete the unfinished files   |
| Docs       | keep-running                | Keep working in the background                    |
| Docs       | notifications-and-sounds    | Notifications and sounds                          |
| Docs       | choose-your-sound           | planned: GM-573                                   |
| Docs       | data-and-speed              | Only on Wi-Fi or without a data limit             |
| Docs       | use-a-proxy                 | Speed limit, several pieces, proxy, IPv4          |
| Docs       | find-your-files             | Saved videos: open, search, remove, delete        |
| Docs       | watch                       | Watch saved videos, see photos                    |
| Docs       | listen                      | Listen to saved sound, also with the screen off   |
| Docs       | collections                 | Sort saved videos into collections                |
| Docs       | choose-several-videos       | Several saved videos at once                      |
| Docs       | read-the-text               | Read the text of a video                          |
| Docs       | search-what-is-said         | Search in what is said in saved videos            |
| Docs       | send-between-phone-and-pc   | Send between phone and PC                         |
| Docs       | send-to-another-phone       | planned: GM-523                                   |
| Docs       | send-in-whatsapp            | planned: GM-329                                   |
| Docs       | save-to-google-drive        | planned: GM-574                                   |
| Docs       | move-to-a-new-device        | Move to another device                            |
| Docs       | save-from-a-terminal        | The command for the terminal                      |
| Docs       | all-options                 | The command for the terminal                      |
| Docs       | save-a-list-of-links        | The command for the terminal                      |
| Docs       | for-scripts                 | The command for the terminal                      |
| Docs       | words-for-problems          | The command for the terminal                      |
| Docs       | set-up-claude               | AI apps                                           |
| Docs       | other-ai-apps               | AI apps                                           |
| Docs       | what-an-ai-app-can-do       | AI apps                                           |
| Docs       | what-ai-apps-did            | AI apps                                           |
| Docs       | install-on-windows-10       | planned: GM-339                                   |
| Docs       | panel-for-a-shared-link     | Open a link from another program                  |
| Docs       | use-your-language           | planned: GM-549                                   |
| Docs       | threads-videos              | planned: GM-563                                   |
| Docs       | tiktok-short-dramas         | planned: GM-240                                   |
| Docs       | two-videos-at-once          | planned: GM-335                                   |
| Docs       | search-by-meaning           | planned: GM-546                                   |
| Docs       | search-by-picture           | planned: GM-545                                   |
| Docs       | send-your-own-files         | planned: GM-524                                   |
| Docs       | send-without-wifi           | planned: GM-567                                   |
| Docs       | send-from-pc-to-pc          | planned: GM-568                                   |
| First page | The whole video             | Quality, plays anywhere, only the sound           |
| First page | Only the sound              | Quality, plays anywhere, only the sound           |
| First page | A part of it                | A part of a video, clips and chapters             |
| First page | A playlist or a channel     | Playlists, channels, posts and profiles           |
| First page | A live stream               | Record a stream, also a planned one               |
| First page | Subtitles                   | Subtitles, also without the video                 |
| First page | WhatsApp statuses           | WhatsApp statuses                                 |
| First page | The photos of a post        | planned: GM-330                                   |

## To check again

What stands on the website before the apps have it. When a ticket is finished, take `planned` away in
`website/src/lib/functions.ts`, read its guide beside the app, look at the last column, and take the line out here.

| Function           | Ticket | Where                                      | What to look at                                                                                      |
| ------------------ | ------ | ------------------------------------------ | ---------------------------------------------------------------------------------------------------- |
| appsPage           | GM-575 | pc-and-phone                               | The buttons. It opens /download and the guides for the terminal and AI apps, so they stay            |
| googleDrive        | GM-574 | save-to-google-drive                       | Which ways passed the trial, and the names of the buttons                                            |
| chooseSound        | GM-573 | choose-your-sound                          | The names of the sounds, how many there are, and which one is the first                              |
| doubleTapFavourite | GM-565 | watch, collections                         | The jump of 10 seconds is gone everywhere, also under Options                                        |
| panelStays         | GM-561 | panel-for-a-shared-link                    | What the panel offers at the end                                                                     |
| threads            | GM-563 | threads-videos                             | The trial. The number and the list of sites, also on the first page                                  |
| otherStories       | GM-325 | tiktok-and-snapchat-stories                | Where a user name is typed, and which of both sites work                                             |
| photos             | GM-330 | photos-of-posts                            | Which sites work, and the option of the terminal                                                     |
| shortDramas        | GM-240 | tiktok-short-dramas                        | The link of a list of episodes                                                                       |
| quickExact         | GM-537 | part-of-a-video                            | Whether phones do it only for H.264                                                                  |
| siteRepair         | GM-540 | when-a-site-changes, privacy page          | The name of its switch, and the address that is asked                                                |
| twoAtOnce          | GM-335 | two-videos-at-once, save-several-videos    | Its place in Settings, and whether it is on at first                                                 |
| joinWhileSaving    | GM-539 | free-space, download page                  | How much space it needs then                                                                         |
| windows10          | GM-339 | install-on-windows-10, download page       | The result of the test, "Windows 11" on all buttons, and the day on which Microsoft ends its support |
| store              | GM-340 | microsoft-store, download and privacy page | Smart App Control, and how the engine is renewed there                                               |
| winget             | GM-219 | install-with-winget, download page         | Whether Microsoft has accepted it                                                                    |
| android8           | GM-552 | install-on-android, download page          | What is left out on Android 8 and 9                                                                  |
| languages          | GM-549 | use-your-language                          | The list of languages, and the place in Settings                                                     |
| rightToLeft        | GM-550 | use-your-language                          | The languages from right to left                                                                     |
| websiteLanguages   | GM-551 | use-your-language                          | Which pages stay in English                                                                          |
| sendToPhone        | GM-523 | send-to-another-phone, privacy page        | Where Receive is, and whether six digits are compared                                                |
| sendAnyFile        | GM-524 | send-your-own-files, privacy page          | The names of both choices, and the limit of 100                                                      |
| sendAnywhere       | GM-567 | send-without-wifi, privacy page            | Which of the ways passed the trial                                                                   |
| sendToPc           | GM-568 | send-from-pc-to-pc, privacy page           | The names of the buttons, and where the neutral name is changed                                      |
| sendInWhatsApp     | GM-329 | send-in-whatsapp                           | 90 seconds, ten pieces, and where the buttons are                                                    |
| searchByPicture    | GM-545 | search-by-picture, privacy page            | The names of the buttons, and the size of the model                                                  |
| searchByMeaning    | GM-546 | search-by-meaning, privacy page            | The languages that were tried                                                                        |

After the bar of the phone joins the edge (GM-569), all pictures of the phone app are made again, also those in the scene of the first page.
