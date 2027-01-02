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
| F24         | Use a copied link                                 | yes     | yes    | no (a)                 | no (b)                         | no (d)  |
| F18, F41    | Several links, also from a text file              | yes     | yes    | from a text file       | no (b)                         | yes     |
| F33         | Search YouTube                                    | yes     | yes    | no (a)                 | yes, 10 videos                 | no (d)  |
| F3, F4, F12 | Quality, plays anywhere, only the sound           | yes     | yes    | yes                    | a resolution or only the sound | yes     |
| F27         | Say when YouTube offers only a low quality        | yes     | yes    | yes                    | yes                            | no (d)  |
| F20, F28    | File types, also with conversion                  | yes     | yes    | yes                    | from Settings                  | yes     |
| F36         | Language of the sound, kind of picture, file size | yes     | yes    | from Settings          | from Settings                  | no (d)  |
| F41         | Presets                                           | yes     | yes    | yes                    | yes                            | no (d)  |
| F5, F6      | Save, see the progress and check the file         | yes     | yes    | yes                    | yes                            | yes     |
| F7          | Cancel, and keep or delete the unfinished files   | yes     | yes    | yes, deletes them      | yes, deletes them              | yes     |
| F8          | The save folder                                   | yes     | yes    | yes                    | from Settings                  | yes     |
| F23         | Save without waiting for the details              | yes     | yes    | yes                    | yes                            | no (d)  |
| F10, F19    | The queue: start, stop, order, try again          | yes     | yes    | takes its turn         | takes its turn                 | yes     |
| F46         | Change what waits, and undo                       | yes     | yes    | no (a)                 | no (b)                         | no (d)  |
| F67         | Drag waiting videos into another order            | yes     | yes    | no (a)                 | no (b)                         | no (d)  |
| F41         | Start the queue at a chosen time                  | yes     | yes    | no (a)                 | no (b)                         | no (d)  |
| F11         | Go on after an interruption                       | yes     | yes    | the same command again | the same video again           | yes     |
| F13, F35    | Subtitles, also without the video                 | yes     | yes    | from Settings          | from Settings                  | yes     |
| F32         | Playlists, channels, posts and profiles           | yes     | yes    | no (a)                 | the first 30 videos            | yes     |
| F32         | Follow a list and look for new videos             | yes     | yes    | no (a)                 | no (b)                         | yes     |
| F53         | Save the new videos of a followed list by itself  | yes     | yes    | no (a)                 | no (b)                         | GM-266  |
| F38         | A part of a video, clips and chapters             | yes     | yes    | no (a)                 | no (b)                         | yes     |
| F38         | Sponsor parts                                     | yes     | yes    | from Settings          | from Settings                  | no (d)  |
| F39         | Record a stream, also a planned one               | yes     | yes    | no (a)                 | no (b)                         | yes     |
| F29, F37    | Details, chapters, cover and description          | yes     | yes    | from Settings          | from Settings                  | no (d)  |
| F34         | Names, folders and dates of files                 | yes     | yes    | from Settings          | from Settings                  | no (d)  |
| F14, F42    | Saved videos: open, search, remove, delete        | yes     | yes    | shown in Saved         | shown in Saved                 | no (d)  |
| F45         | Say what was saved before                         | yes     | yes    | no (a)                 | no (b)                         | yes     |
| F47         | Failed downloads with their reason and log        | yes     | yes    | yes, the reason        | yes, the reason                | yes     |
| F50         | Watch saved videos, see photos                    | yes     | yes    | no (a)                 | single pictures                | GM-266  |
| F50, F57    | Shuffle the saved videos                          | yes     | yes    | no (a)                 | no (b)                         | no (d)  |
| F42         | Oldest first in Saved                             | yes     | yes    | no (a)                 | no (b)                         | no (d)  |
| F42         | Move to another device                            | yes     | yes    | no (a)                 | no (b)                         | no (d)  |
| F70         | Back up and restore                               | yes     | yes    | no (a)                 | no (b)                         | no (d)  |
| F71         | Save or back up into Google Drive                 | yes     | yes    | from Settings          | from Settings                  | no (d)  |
| F54         | Send between phone and PC                         | yes     | yes    | no (a)                 | no (b)                         | GM-266  |
| F55         | Read the text of a video                          | yes     | yes    | yes                    | yes                            | GM-266  |
| F68         | Search in what is said in saved videos            | yes     | yes    | yes                    | yes                            | no (d)  |
| F56         | Sort saved videos into collections                | yes     | yes    | no (a)                 | no (b)                         | GM-266  |
| F57         | Listen to saved sound, also with the screen off   | yes     | yes    | no (a)                 | no (b)                         | GM-266  |
| F58         | A name of its own for a video                     | yes     | yes    | yes, before saving     | no (b)                         | no (d)  |
| F60         | Mark favourites                                   | yes     | yes    | no (a)                 | no (b)                         | no (d)  |
| F66         | Several saved videos at once                      | yes     | yes    | no (a)                 | no (b)                         | no (d)  |
| F25         | Only on Wi-Fi or without a data limit             | yes     | yes    | from Settings          | from Settings                  | no (d)  |
| F40         | Speed limit, several pieces, proxy, IPv4          | yes     | yes    | from Settings          | from Settings                  | no (d)  |
| F30         | Websites that nobody tested                       | yes     | yes    | yes                    | no (b)                         | no (d)  |
| F31         | An optional sign-in for a site                    | yes     | yes    | from Settings          | from Settings                  | yes     |
| F31         | After a bot check: ask again, or be reminded      | yes     | yes    | no (a)                 | no (b)                         | yes     |
| F9, F26     | Updates of Grabmux and of the engine              | yes     | yes    | no (a)                 | no (b)                         | yes     |
| F63         | Renew the engine without asking                   | yes     | yes    | from Settings          | from Settings                  | no (d)  |
| F64         | Show subtitles while watching                     | yes     | yes    | no (a)                 | no (b)                         | no (d)  |
| F65         | Go on where a long video was stopped              | yes     | yes    | no (a)                 | no (b)                         | no (d)  |
| F15         | Light and dark theme                              | yes     | yes    | no (e)                 | no (e)                         | no (d)  |
| F15         | Everything larger or smaller                      | yes     | no (m) | no (e)                 | no (e)                         | no (d)  |
| F15         | Colors of the wallpaper                           | no (l)  | yes    | no (e)                 | no (e)                         | no (d)  |
| F17         | Notifications and sounds                          | yes     | yes    | no (f)                 | no (f)                         | GM-266  |
| F17         | Choose the notification sound                     | yes     | yes    | no (f)                 | no (f)                         | no (d)  |
| F17         | Progress in the status bar                        | no (k)  | yes    | no (f)                 | no (f)                         | no (d)  |
| F16, F51    | Keep working in the background                    | yes     | yes    | ends by itself         | ends by itself                 | GM-266  |
| F44         | Which sites work, and a fault for everyone        | yes     | yes    | no (a)                 | no (b)                         | yes     |
| F21         | Report a problem                                  | yes     | yes    | no (a)                 | no (b)                         | yes     |
| F61         | What Grabmux can do, short hints, what is new     | yes     | yes    | no (i)                 | no (i)                         | no (d)  |
| F62         | Send Grabmux to a friend                          | yes     | yes    | no (j)                 | no (j)                         | no (d)  |
| F69         | Both apps, the terminal and AI apps on one page   | yes     | yes    | no (j)                 | no (j)                         | GM-266  |
| -           | Help, About and licences                          | yes     | yes    | yes, the help          | no (b)                         | yes     |
| F43         | WhatsApp statuses                                 | no (g)  | yes    | no (g)                 | no (g)                         | yes     |
| F59         | Three pages from the icon of the app              | no (h)  | yes    | no (h)                 | no (h)                         | no (d)  |
| F48         | The command for the terminal                      | yes     | no (c) | yes                    | use the same program           | GM-266  |
| F49         | AI apps                                           | yes     | no (c) | starts the server      | yes                            | GM-266  |

## Why something is missing

- **(a)** One command saves one video, or the videos of a text file one after the other (GM-333), and ends. If it fails, it prints the reason and asks nobody to report it, so it names no form. A choice among several videos, or something to look at, needs the window. Lists do not follow for now, because one short line could then send hundreds of requests.
- **(b)** An AI app reads text that strangers wrote, so it gets only what is needed to find a video and to save
  it (GM-269, GM-333). One call saves one video, so it can read a list and never save one. It is never told to report something, so it names no form either. A name for the file could come from such a text too (GM-334). It cannot change or delete anything, or choose a website that nobody tested.
- **(c)** Phones have no terminal of this kind, and an AI app cannot start a program there.
- **(d)** The website explains how to begin and what people ask most. The app explains this where it is used.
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

Google Drive (F71) is in both apps, and does not work alike. Drive for Windows is a folder in which every program can write, so
Grabmux saves and backs up there by itself. Android gives other apps no folder of Drive. So the phone hands its files to the app of
Drive with a line below Share, and a backup goes there in groups of 200 files. Android tells nobody what became of them, so
Grabmux asks the user after each group.

The menu of a saved video has the line Send in both (GM-581), and what is behind it is not the same. Windows has only "Send to phone"
and Copy link there: a PC has no Share menu for a file, its picture is dragged into another program instead, and Google Drive is a folder.
Show in folder is no sending, so it stays in the menu. Two lines are few for a level of their own. It is there because the menu of Windows
was at its limit of 14 lines too, and because the same word is then in the same place in both apps. Several chosen videos can only be sent
to the phone on Windows, so "Send to phone" stands in the dark line there without Send. No app has Edit yet, because no tool for it exists.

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
| Back up and restore                              | `getBackupWork`, `chooseBackupFolder`, `startBackup`, `stopBackup`, `openRestore`, `startRestore`                                                                  |
| Save or back up into Google Drive                | `findDrive`, `saveInDrive`                                                                                                                                         |
| Send between phone and PC                        | `openSending`, `answerSending`, `closeSending`, `onSending`, `getDevices`, `forgetDevice`                                                                          |
| Read the text of a video                         | `getText`, `getWordsBelow`, `openLinkBelow`, `stopText`, `copyText`, `saveText`, `--text`, `--language`, `read_text`                                               |
| Search in what is said in saved videos           | `keepTexts`, `findInTexts`, `findBelowVideos`, `getKeptTexts`, `addTexts`, `stopTexts`, `deleteTexts`, `--find`, `search_saved`                                    |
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
| Renew the engine without asking                  | `renewsItself`, `renewalOffered`, `countFailedAgain`, `tryFailedAgain`                                                                                             |
| Colors of the wallpaper                          | `wallpaperColours`                                                                                                                                                 |
| Light and dark theme                             | `theme`                                                                                                                                                            |
| Everything larger or smaller                     | `windowZoom`                                                                                                                                                       |
| Notifications and sounds                         | `notifications`, `sounds`, `onSound`                                                                                                                               |
| Choose the notification sound                    | `notificationSound`, `lookAtSounds`, `chooseSound`                                                                                                                 |
| Progress in the status bar                       | `statusBar`                                                                                                                                                        |
| Keep working in the background                   | `hiddenNoticeRead`, `whenClosed`                                                                                                                                   |
| Which sites work, and a fault for everyone       | `getOutage`, `closeOutage`                                                                                                                                         |
| Report a problem                                 | `openFeedback`, `openReport`, `noteCrash`, `getHealth`, `copyCrashes`                                                                                              |
| What Grabmux can do, short hints, what is new    | `getHint`, `noteForHints`, `hintShown`, `endHint`, `getNews`, `newsSeen`                                                                                           |
| Send Grabmux to a friend                         | `copyForFriend`                                                                                                                                                    |
| Both apps, the terminal and AI apps on one page  | `copyAppsAddress`                                                                                                                                                  |
| Help, About and licences                         | `getAbout`, `openLicence`, `openWebsite`, `copyLink`, `getSettings`, `setSettings`, `--help`, `--version`                                                          |
| The command for the terminal                     | `getTerminalSetup`, `copyTerminalLine`                                                                                                                             |
| AI apps                                          | `aiApps`, `getAiSetup`, `copyAiSetup`, `aiSavedVideos`, `showAiFile`, `getAiActivity`, `stopAiSaves`                                                               |

## What the website names

The words are those of the website: a guide on the page Help, or a line under "What it saves" on the first page.

| Where      | Name                                  | Function                                  |
| ---------- | ------------------------------------- | ----------------------------------------- |
| Help       | first-video                           | Paste a link and see what it leads to     |
| Help       | where                                 | The save folder                           |
| Help       | which-videos                          | Save, see the progress and check the file |
| Help       | quality                               | Quality, plays anywhere, only the sound   |
| Help       | queue                                 | Several links, also from a text file      |
| Help       | subtitles                             | Subtitles, also without the video         |
| Help       | continue                              | Go on after an interruption               |
| Help       | lists                                 | Playlists, channels, posts and profiles   |
| Help       | part                                  | A part of a video, clips and chapters     |
| Help       | streams                               | Record a stream, also a planned one       |
| Help       | statuses                              | WhatsApp statuses                         |
| Help       | phone                                 | Open a link from another program          |
| Help       | website                               | Save, see the progress and check the file |
| Help       | install                               | Updates of Grabmux and of the engine      |
| First page | The best quality, or the one you pick | Quality, plays anywhere, only the sound   |
| First page | Only the sound                        | Quality, plays anywhere, only the sound   |
| First page | Subtitles                             | Subtitles, also without the video         |
| First page | Playlists and channels                | Playlists, channels, posts and profiles   |
| First page | A part of a video                     | A part of a video, clips and chapters     |
| First page | Streams that are still running        | Record a stream, also a planned one       |
| First page | Several videos in a row               | The queue: start, stop, order, try again  |
| First page | Downloads that were interrupted       | Go on after an interruption               |
