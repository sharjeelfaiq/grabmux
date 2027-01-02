# The Android app

What the Android app has to do, and how each function of the desktop app works on a phone. The
owner asked on 2026-12-25 for an app like the desktop app with all its functions, built with
React Native and Expo (GM-089). [../requirements.md](../requirements.md) describes the functions
themselves. Their numbers are the same here.

It runs on Android 10 and newer, on 64-bit phones and tablets. The phone does all the work. There
is no server and no Grabmux account.

## Functions

| ID  | Function                    | On Android                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Ticket                 |
| --- | --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- |
| F1  | Accept a pasted link        | The same                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | GM-107                 |
| F2  | Show what it points to      | The same                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | GM-107                 |
| F3  | Offer quality choices       | The same                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | GM-108                 |
| F4  | Default to best quality     | "Plays anywhere" is the default, because it opens in almost every player on a phone. Best quality is one tap away                                                                                                                                                                                                                                                                                                                                                                            | GM-108                 |
| F5  | Merge into one file         | The same                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | GM-098, GM-104         |
| F6  | Show progress               | The same                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | GM-109                 |
| F7  | Cancel a download           | The same, also from the notification, which can pause the queue too                                                                                                                                                                                                                                                                                                                                                                                                                          | GM-102, GM-109         |
| F8  | Choose the save folder      | The default is `Download/Grabmux`. Another folder is chosen with Android's own picker                                                                                                                                                                                                                                                                                                                                                                                                        | GM-101, GM-110         |
| F9  | Update the download engine  | yt-dlp is replaced inside the app. Android runs programs only from an installed app, so Python, QuickJS and FFmpeg come with a new version of Grabmux                                                                                                                                                                                                                                                                                                                                        | GM-100, GM-119         |
| F10 | Queue several links         | The same                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | GM-113                 |
| F11 | Resume after interruption   | The same                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | GM-112                 |
| F12 | Save audio only             | The same                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | GM-108                 |
| F13 | Save subtitles              | The same                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | GM-115                 |
| F14 | Keep a local history        | The same. "Show in folder" opens Android's Files app, and a video can also be shared with another app                                                                                                                                                                                                                                                                                                                                                                                        | GM-116                 |
| F15 | Light and dark themes       | It follows the phone. It can take the colours of the wallpaper too                                                                                                                                                                                                                                                                                                                                                                                                                           | GM-106                 |
| F16 | Keep the PC awake           | A foreground service keeps the work going with the screen off and in other apps. Android 14 and newer let such work go on without a limit of hours if it began on the screen. Otherwise Android 15 and newer allow about 6 hours a day. After that the queue waits with its files, a notification says so, and opening Grabmux goes on                                                                                                                                                       | GM-102                 |
| F17 | Tell when it ends           | A notification shows the progress, because Android has no taskbar. Since Android 16 it is in the status bar too. Another one tells when a download or the queue ends, and opens, shares or tries it again. The sound can be chosen from five of Grabmux and all notification sounds of the phone. Each choice is a new category of notifications, because no app can change the sound of one that is there ([source](https://developer.android.com/develop/ui/views/notifications/channels)) | GM-102, GM-117, GM-573 |
| F18 | Paste several links         | The same                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | GM-114                 |
| F19 | Try again in the queue      | The same                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | GM-113                 |
| F20 | Audio as M4A                | The same                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | GM-108                 |
| F21 | Feedback form               | The same                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | GM-121                 |
| F22 | Open a video from a link    | `grabmux://video/<video ID>` and `grabmux://open/<encoded link>` work, and Grabmux is in the share menu of other apps, with a small panel. Neither starts a download                                                                                                                                                                                                                                                                                                                         | GM-118                 |
| F23 | Save without waiting        | The same, also after a link was shared from another app                                                                                                                                                                                                                                                                                                                                                                                                                                      | GM-220                 |
| F24 | Use a copied link           | The same, when Grabmux comes to the screen. Android lets no app read the clipboard from behind other apps, so there is no notification. The share menu does that job                                                                                                                                                                                                                                                                                                                         | GM-223                 |
| -   | Move to another device      | The same file. Android's own picker chooses where it goes. An entry of the copy finds its file in Downloads only if this installation saved it, because Android hides the files of others                                                                                                                                                                                                                                                                                                    | GM-217                 |
| F70 | Back up and restore         | Back up hands the list and the files to the app of Google Drive, or to another one from the Share menu. Restore copies them back from Android's own picker. See [below](#back-up-and-restore-f70)                                                                                                                                                                                                                                                                                            |
| F71 | Save into Google Drive      | A button Google Drive stands beside Share in the three dots of a video, for several videos, for one chapter and after a download. It is there only with its app. Drive for Windows is a folder in which programs can write, and Android gives other apps no folder of Drive (GM-574)                                                                                                                                                                                                         |
| -   | Links from a text file      | Android's own picker chooses it, or another app shares it to Grabmux as a text file. There is no window to drop it on                                                                                                                                                                                                                                                                                                                                                                        | GM-204                 |
| -   | Websites that nobody tested | The same, with the same notice and the same checks of every connection. A link that another app shares counts as pasted                                                                                                                                                                                                                                                                                                                                                                      |
| -   | Optional YouTube sign-in    | The same rules. The cookie file is chosen with Android's file picker, and the key that protects it stays in Android's Keystore. Not every app behind the picker lets Grabmux delete the exported file; then Grabmux says how to do it                                                                                                                                                                                                                                                        | GM-120                 |
| -   | Updates of Grabmux itself   | It finds a newer Android version on GitHub, checks it and gives it to Android's installer, which asks the user                                                                                                                                                                                                                                                                                                                                                                               | GM-123                 |
| -   | Installer                   | One signed APK file. Android installs, updates and removes it                                                                                                                                                                                                                                                                                                                                                                                                                                | GM-128                 |

## More sites and functions

[The desktop document](../requirements.md#more-sites-and-functions) lists what comes next, F25 to F44,
with its rules (GM-135). The Android app gets the same. Differences known so far:

| ID  | Difference on Android                                                                                                                                  |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| F25 | Android says whether a connection costs data. Windows says whether a connection is metered                                                             |
| F26 | A preview that needs a newer Python than the one in the app is refused                                                                                 |
| F38 | A phone makes only H.264, so an exact cut converts the whole part of other videos. Where it can't read AV1, the normal cut is saved and a note says so |
| F39 | Android can end very long work behind other apps. The app says so before a recording, and saves what is there. The notification has "Stop and save"    |
| F41 | A start at a chosen time needs a permission for exact alarms, which is asked for only when it is used                                                  |
| F43 | Android only. No open folder with WhatsApp statuses is known on Windows                                                                                |

### Back up and restore (F70)

Android gives no app a folder of Google Drive, and Grabmux has no sign-in there. So the phone hands its files to the app of Drive,
as Share does, and the user chooses the account and the folder there (GM-574).

- "Back up and restore" is in Settings, Lists. Without Google Drive on the phone it opens the Share menu instead, and says so.
- Before anything is handed over, Grabmux says how many files are new, how large they are and how many steps it takes. Android
  hands over at most 200 files at once. The first step has the list and 199 files.
- Android tells no app what another one did with the files. So Grabmux asks after each step whether they were saved. Only a yes counts them
  as backed up. A no hands the same files over again, and "Stop here" leaves the others for next time.
- The question is kept before the other app opens, because Android can end Grabmux behind it. It comes back in Settings.
- A video with several files counts with its last one. The list has a new name each time, because nothing in Drive can be
  replaced from here, and all lists of a backup are read together.
- A restore uses Android's own picker. If the list or some videos are missing, "Choose more files" adds them. Drive may
  have to load a file first, so its size is not always known before. Stop ends that too.
- What happens with the chosen files is the same as on Windows: see [Back up and restore](../requirements.md#back-up-and-restore). A backup of
  either app can be brought back in the other one.
- It needs no new permission. The screen stays on while files are copied.

### WhatsApp statuses (F43)

WhatsApp keeps the photos and videos of statuses that the user has watched in a folder on the phone,
for about 24 hours. Grabmux shows them on a page of its own and copies what the user chooses.

- The button for it is there only when WhatsApp or WhatsApp Business is installed.
- The user gives the folder once in Android's own picker. Grabmux gets the right to read it, not to
  change it, and asks for no permission for all files. The folder is read only while the page is open.
- A copy is the same file, byte for byte. It goes to the save folder and never replaces another file.
- The history keeps the name of WhatsApp's file, to mark what was saved. It keeps no link and does not
  say who posted the status.
- With both photos and videos, All, Videos and Photos stand above them, as under Saved (GM-326). Ticks
  stay when this changes, and the dark line says how many of them are not in view.
- A tap opens a status on the whole screen, on the page that also plays saved videos (GM-327). A swipe goes to
  the next one, in the order and with the filter of the page. Save stands at the bottom, and the user stays there.
- Looking copies nothing: the player and the picture read WhatsApp's own file. If it disappears meanwhile, a short
  line says so and the next one follows.
- The circle on a tile, or holding the tile, chooses it. Dragging on without letting go chooses all on the way, as under
  Saved. While one is chosen, a tap chooses too, and Back first takes all ticks away.
- Statuses with only text or a voice message are left out, because there is no photo or video of them.

### All apps on one page (F69)

A phone cannot install a program for Windows. So the address of the download page goes to the PC through the Share menu, in a mail or
a chat, or it is copied (GM-575). The code for a camera is only on Windows, because the camera of the PC is seldom at hand. Terminal and
AI apps need a PC, so the phone opens their guides on the website.

### Several saved videos at once (F66)

- Holding a picture under Saved chooses it, with one light tap. Dragging on without letting go chooses all on the way, and
  going back lets them go again. If the first one was chosen already, the way takes them out. Near the upper or lower edge the
  list moves on by itself.
- From then on a tap adds one or takes it out, and plays nothing. The page does not turn with a swipe. Back, Cancel or taking
  the last one out ends it, and so does another part of the app.
- Select in the three dots is the second way. Then each picture is a tick for a screen reader.
- The dark line says how many are chosen and how large their files are. Share and Delete files stand in it, and Collections,
  Send to PC and Remove from list behind its three dots. Windows has room for all, and Show in folder in place of Share.
- What has no file can only leave the list, and the line says how many of them there are. One Undo brings all back. Deleting
  asks once, with the number and the size. Whatever could not be deleted stays chosen, and a message says why.
- Android shares at most 200 files at once, because it hands over no longer list. Sending takes 100.
- On Windows, a click with Ctrl adds or takes out, one with Shift chooses all up to there, and Ctrl+A all that are shown.
  Escape ends it. Dragging one of them into another program takes the files of all.

### Another order in the queue (F67)

- Holding a waiting video under Downloading picks it up with one light tap, and it follows the finger. On Windows it is dragged
  with the mouse. The others make room once it covers half of them. Near the upper or lower edge the page moves on by itself.
- Letting go puts it there, and the next download follows the new order. Escape, Back or a second finger puts it back.
- A list moves as one, and a video of a list only inside it. What is being saved, done or failed cannot be picked up, and
  nothing goes above the one that is being saved.
- When the queue changes meanwhile, the row stays held. When it has started itself, it goes back.
- Move up, Move down, To the top and To the end in the three dots are the second way. A screen reader hears the new place.
- A finger on a touch screen of Windows scrolls, and the menu does the rest there.

### Watching saved videos (F50)

A press on the picture of a saved video plays it, and one on a saved photo shows it whole. One fills the screen at a time, and an upright
one fills all of it when at most a quarter of its picture is lost.

A photo stays until the user goes on. It has only the options Open in another app and Delete file.

Favourite, Share, Collections and Options stand on the lower right, below each other, and beside each other in a low window. On
Windows, Show in folder is in the place of Share, and the key H marks a favourite. A status that is not saved has Save there
instead. The others come once it is saved.

| What to do                     | On Windows                                   | On Android                                    |
| ------------------------------ | -------------------------------------------- | --------------------------------------------- |
| Go to the next one or the last | Wheel, arrow keys, two buttons               | Swipe, arrow keys, buttons of a screen reader |
| Pause and play                 | Click, space bar, button                     | Tap, button of a headset or keyboard          |
| Play at 2x                     | Hold the mouse at an edge, or Options        | Hold an edge, or Options                      |
| Options                        | Right click, or the three dots               | Hold the middle, or the three dots            |
| Mark a favourite               | The heart, the key H, or Options             | Tap twice, the heart, or Options              |
| Move in the video              | The line, or arrows to the side              | The same                                      |
| Fill the screen                | Options                                      | Two fingers, or Options                       |
| Show it on the whole screen    | Double click, the keys F and F11, or Options | It is there already                           |
| Bring the buttons back         | Right click, Escape                          | Hold the middle, Back                         |
| Subtitles                      | Options, or the key C                        | Options                                       |

- The list is the one of the page Saved, with its order and filter, so videos and photos follow each other. It ends after the last video, and
  nothing is suggested or noted.
- Options, After the video, has Repeat, Next video, Shuffle and Stop. The choice stays until it is changed or Grabmux is closed.
- With Shuffle (GM-584), the next one is any other of this list, by itself after the end and with every way to go on. The way back
  leads to the one before. Each comes once, and the list ends after the last one. The parts of a video that was split stay
  together. Any other choice brings the order of the page back, and the video that is open plays on. A list of photos alone
  keeps its order, because a photo has no such choice. Grabmux does not know which videos were forgotten, because it does
  not record what was watched.
- Sound files are left out. A file that is gone or that the device cannot play is passed with a line
  that says so. If the user has pressed exactly this one, it opens in another app.
- Playing stops when the app is left. On Android it also stops for a call, for another app that plays
  something and when headphones are pulled out. It goes on only when the user wants it.
- Only the one in view and the next one are loaded, however long the list is.
- Two quick taps anywhere on a saved video or photo mark it as a favourite (GM-565), like on Instagram and TikTok. A heart
  appears where the finger was and goes by itself, and the video plays on. Two more taps never take the mark back, because nobody
  should lose one by mistake. So a single tap waits a quarter of a second before it pauses. A status that is not saved yet has
  nothing to mark, so a tap pauses it at once. On Windows, a double click shows the whole screen as before.
- While the line is dragged, the phone shows the picture of that place, or one that is at most a second away. The player of Android
  has a mode for this, in which nothing plays. It is on only while the finger is there.
- On the whole screen of Windows (GM-314), the title bar is gone, and Escape or a way back leads to the window, which has its
  old size and place. The buttons and the pointer go after 3 seconds without a move and come back with the next one. They stay
  while a menu is open, while the video is paused, and while the keyboard is on a button.
- Two fingers make the picture larger until it fills the screen, or show it whole. The choice holds until the page is closed.
  Windows has no such touch, so it is only in Options there.
- Options has the subtitles that were saved with the video, in its file or beside it (F64). They are off at first. The choice
  counts for the next videos, with the same language if it is there. On Windows, the key C turns them off and on.
- Programs cannot open the addresses of Android. So the app itself reads the file and gives it to FFmpeg, which takes the
  subtitles out, and no copy of the video is made.
- A video of 10 minutes or more goes on where it was stopped (F65), and a note offers its beginning. The first and last 30
  seconds are never remembered. Watching and Listen only share the place.

### Listening to saved sound (F57)

The functions are the same as [on Windows](../requirements.md#listening-to-saved-sound).

- `ListenService.kt` keeps the sound going behind other apps. It is a service for playing media, which has no limit of six
  hours a day as the one for downloads has. Android shows its notification with the buttons, also on the lock screen.
- It uses Media3, which is in the app already because expo-video plays the videos with it. The background mode of expo-video
  itself is not used: it takes away the other notifications of the app, has no button for the next one, and a press on its
  notification opens nothing.
- Pulling the line up opens the large view, which follows the finger (GM-313). The small picture grows into the large one, and
  goes back into the line when the view is closed or pulled down. A finger that lets go early changes nothing.
- A swipe on the line to the left plays the next sound, and to the right the one before. At the ends and with one sound only,
  the line gives way a little and comes back. It never goes to another page. A press on the line and the buttons in the large
  view do the same, also for screen readers.
- After a pause of some minutes, Android ends the player. Its place is remembered before that.

### A name of its own for a video (F58)

The functions are the same as [on Windows](../requirements.md#a-name-of-its-own-for-a-video).

- In Downloads the address of a file stays the same. In a chosen folder it is made of the name, so the history gets the new one.
- Android itself adds the number if a name is taken, like `(1)`. Android 10 forgets it in its list of files, so Grabmux
  writes it there.
- Every panel and question stays above the keyboard.

### Three lines at the icon of the app (F59)

Holding the icon of Grabmux shows Paste, Statuses and Downloading. They do the same as the buttons of the bar in the app.

- The app gives the lines to Android at each start, so they are there after the first one. Some home screens do not show
  such a menu.
- While a download runs, Android 10 shows its notification there with only the first two lines.
- Paste waits until the window has the focus, because Android lets no app read earlier what was copied. A video that is open
  stays, and a short message says so.
- Until the notice about permission was read, all three lead to the first page.
- The lines open an invisible page of their own (`Shortcuts.kt`), which other apps cannot open. It notes the press and brings
  the app to the front. If the app itself were opened with the name of the line, Android would repeat the press whenever it
  starts the app again that it had ended.

## Swipe between the parts

Saved, Statuses and Downloading lie beside each other in the order of the bar (GM-303). A swipe to the side goes to the next
one, and the mark in the bar goes along. Without WhatsApp there are two of them.

- Android itself moves the pages (a `ScrollView` with pages), so a busy app does not slow them down. No package is needed.
- React Native's row looks only at how far a finger went aside. So `SteadySwipe.kt` keeps it still when the finger went
  further up or down.
- A second after the start, the parts beside the shown one are made ready, but hidden (`Activity` of React). They follow no
  news and read nothing until a finger brings them in. The folder of WhatsApp is read once the swipe has ended there.
- Filters that do not fit move under the finger themselves. Those that fit leave the swipe to the page.
- Nothing swipes while the keyboard or a panel is open. The edges of the screen belong to Android's back gesture.
- Each part keeps its place in the list. The statuses of the last time stay until the folder was read again.

## A long list

Saved and Statuses draw only what is near the screen (GM-312). [docs/requirements.md](../requirements.md#thousands-of-saved-videos)
says what both apps do.

- `long-list.tsx` does it. React Native's own `FlatList` puts each row into a part of its own, and a picture could not glide from
  the end of one row to the beginning of the next when a video is added or removed. The places of the others are calculated from
  the heights that were seen, and what is in view stays still when one above it turns out to be higher.
- A page of more than four screens has a handle at its right edge while a finger scrolls. Dragging it goes quickly through the
  page, and the month of the videos stands beside it, like "November 2026". In another order than that of time there are no words.
- The handle takes only a finger that begins on it. Beside it, and once it has gone, the edge belongs to Android's back gesture.
- A press on the open part jumps near the beginning and glides only the last two screens. With less motion it jumps.
- Windows needs no handle, because its scroll bar does the same.

## Swipe back

On every page above the parts of the bar, a swipe to the right goes one step back (GM-304): Settings, the sites, About, What
Grabmux can do, Search, Planned, Unfinished downloads, Following, and a log or a licence. It may start anywhere.

- It calls the same `goBack` as the button on the page and the gesture of Android, so all three lead to the same place.
- `page-stack.tsx` keeps the pages through which Back leads on top of each other, each as it was left. `SwipeAway.kt` moves
  the upper one with the finger and makes the others invisible, also for screen readers and keys. The parts of the bar and a
  video that plays are left out, because a swipe means something else there. The list stays below a video, so that its picture
  can go back to its place (GM-307).
- The page goes when the finger went a third of the width or was quick, from `PULL` in `mobile/src/ui/motion.ts`.
- A swipe that starts on something that moves to the side itself, or on marked words, stays with that. The edges belong to
  Android. When it takes the finger for its own gesture, the page glides back, so nothing counts twice.
- After letting go, `Spring.kt` moves the page on as fast as the finger was. A finger that touches it on its way stops it there.
- What was half typed in Search is there again when it is opened the next time, however it was left.
- Android's own preview of the page behind (predictive back) stays off. React Native listens to it only from Android 16 on, so
  with it Back would close the app on Android 13 to 15. And while an app handles Back itself, Android shows no preview.

## Pull a panel down

Every panel from the lower edge closes with a pull down or a quick flick (GM-305). A short line at its top shows that. It is
built once, in `mobile/src/ui/above/sheet-room.tsx`, with the same `SwipeAway.kt` and the same `PULL` as the swipe back.

- The pull does what a press beside the panel does, so it closes all steps at once. Back still goes one step back.
- The pull may start anywhere on the panel. If something there can still be scrolled up, that goes first. Only the strip with
  the line always pulls.
- Questions, like deleting files or stopping a download, stand in the middle and cannot be pulled away.

## Things that Android does not have

| On Windows                                     | On Android                                                                                                        |
| ---------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| Progress on the taskbar button                 | The progress is in a notification                                                                                 |
| A question when closing                        | Not needed. The download goes on when Grabmux is closed or swiped away, and can be cancelled there                |
| An icon beside the clock for the hidden window | Its notification is there while something is being saved, recorded or converted. Without work, nothing has to run |
| Sizes of the window                            | The screens fit from 320 dp width to a tablet, upright and sideways. From 600 dp the parts stand at the left edge |
| Any folder on any drive                        | Android's own folder picker does not offer every folder, for example not the top of the storage                   |
| Replacing every program of the engine          | Only yt-dlp can be replaced by itself, see F9                                                                     |

## The queue at a chosen time (GM-218)

- Android opens Grabmux at that time with an exact alarm, also when it was closed, and the queue starts behind other apps.
- Android 12 and 13 allow exact alarms at once, and newer versions only after the user's yes. Grabmux asks for it only once a time is
  set: "Allow in Android" opens the right page.
- Without the permission, Android may not start such work behind other apps
  ([source](https://developer.android.com/develop/background-work/services/fgs/restrictions-bg-start)). A notification at
  about that time then offers to start.
- Android forgets alarms when the phone is restarted. Grabmux keeps its next alarm and its next reminder, and sets them again
  after a restart (GM-287). If the time has passed meanwhile, a notification offers to start.
- After Grabmux was ended in Android's settings, nothing can wake it until it is opened. It then says that the queue did not start.
- Android 15 and newer end work that an alarm began after about 6 hours a day, and the app says so beside the time.

## Long downloads (GM-287)

- On Android 14 and newer, work that begins while Grabmux is on the screen is handed over to a "user-initiated data transfer job".
  It has no limit of hours ([source](https://developer.android.com/develop/background-work/background-tasks/uidt)).
- Android begins such a job only while the app can be seen and only with a network. So the foreground service always begins, and
  the job takes over. Without a network, the service comes back if Android allows it, and the job returns with the network.
- Work that an alarm began stays with the service and its 6 hours, until Grabmux is opened.
- Android may still end a job when the phone gets too hot or the memory runs out. The queue then goes on as after every stop.

## Planned streams (GM-198)

- A notification shows what Grabmux waits for. The same exact alarm as for the queue wakes it, one hour before the start and at
  the start. While it looks every few minutes, Android shows that it works.
- Android may still end Grabmux, or stop its work after about 6 hours a day. The app says so beside the list.
- Without the permission for exact alarms, a notification at about that time asks the user to open Grabmux.

## New videos that are saved by themselves (GM-282)

- The same exact alarm wakes Grabmux at the time of the next look, also when it was closed. Android shows that it works while it
  looks and saves.
- Android can delay this or end the work, so the app says beside the time that a look can come late. What was missed is made up
  for when Grabmux is opened.
- Without the permission for exact alarms, a notification at about that time asks the user to open Grabmux.

## The buttons of notifications (GM-476)

- Pause and Cancel go to the service that keeps the work going. They only stop something, and the files stay.
- Watch and Try again open the invisible page of `Shortcuts.kt`, which other apps cannot open. It notes the press, takes the
  notification away and brings the app to the front. So only a press by the user starts a download again.
- Share opens Android's own list of apps without Grabmux. The app that is chosen may read this one file.
- What was not saved because of the folder or a full phone has no Try again. A press on the notification opens Downloading, where
  another folder can be chosen.
- All of them have a picture only if Grabmux has it already
  ([Android: large icon](https://developer.android.com/develop/ui/views/notifications)).
- Android 10 to 15 show a usual line, and Android 16 its style for progress
  ([source](https://developer.android.com/develop/ui/views/notifications/progress-centric)).

## The sign in the status bar (GM-477)

Android 16 can show something that runs now as a small sign in the status bar, at the top of the shade and on the lock screen.
Google calls it a Live Update.

- Only two things use it: a download that the user has just started, with its percentage, and a stream that the user is recording,
  with its length so far. It is gone as soon as that has ended, failed or waits for a connection. A link that is saved with one
  press, like in the panel for a shared link, counts as started by the user if nothing else was being saved.
- The queue, followed lists, planned streams and work in the night never use it. Google wants it only for what the user has started
  and what is urgent for them, and names neither downloads nor anything like them. Its list of what does not belong there has
  the way of a parcel ([source](https://developer.android.com/develop/ui/views/notifications/live-update), read on 12/29/2026).
- It is the usual notification with a wish in it. So Android, or a phone that does not know it, can say no, and nothing is lost.
- A press opens Downloading. A single download has Cancel, which keeps what was saved so far, and a recording Stop and save.
- Who swipes the notification away does not get it back for this video, as Google asks. The download goes on.
- Settings, App, Progress in the status bar switches it off, and Android has a page of its own for it. The line is there only where
  Android knows such a sign. The first Android 16 did not, and got it with an update.

## The panel for a shared link (GM-332)

Who shares a link to Grabmux stays in the other app. A panel comes up from the bottom, and the other app is in view behind it.

- It has the picture, the title, the usual quality with a line to change it, Download and Later. Download works before the details
  are read. Subtitles, a part and everything else open inside the panel.
- After Download the panel says how far it is and can take the download back. When the video is saved, it says so and offers to
  watch and to share it. It never closes by itself (GM-561). Who closes it before leaves the download running, and the panel says so.
- Lists, posts with several videos, streams and what needs more room go on in the whole app. The panel says so first, and
  everything that was chosen goes along.
- A pull, the way back, a press beside it and Close end it. Before Download nothing is saved then. Nothing ever starts by itself.
- It is a second screen of the same app, `ShareActivity.kt`, with the same downloads, queue and database. The whole app stays
  as the user left it, and the panel is not in the list of open apps. A newer link closes the panel of an older one.
- `ShareEntry.kt` is what other apps see. It opens the whole app instead if the user switched the panel off in Settings, App,
  if a text file was shared, or if Grabmux is in the other half of the screen.
- After Grabmux was closed it needs a moment to start. If that takes longer than a quarter of a second, Android itself draws the
  place of the panel first, see `ShareCover.kt`.
- Only the phone has it. On Windows nobody shares links from app to app: they are copied, and a notification offers a copied one.

## The colours of the wallpaper (GM-479)

Since version 12, Android makes colours from the wallpaper, and apps can take them. Yellow stays the usual look of Grabmux.

- Settings, App, Theme has the choice Colors of the wallpaper. It is off at first, and the line is there only where Android makes
  such colours.
- The grounds, the text, what is chosen, the main button and the progress take them. The logo stays yellow. Problems, what worked and
  the outline in keyboard use keep their own colours, because they mean something.
- Android's tones have numbers that say how bright they are, whatever the wallpaper is
  ([source](https://developer.android.com/develop/ui/views/theming/dynamic-colors)). Grabmux takes the ones that are about as bright
  as its own, so the main button is a bright tone with dark words in both themes. A test counts the contrast for fifteen wallpapers.
- A new wallpaper is followed at once, without a restart.

## Sending between the phone and the PC (GM-283)

- The phone always calls the PC and never listens itself. So Android needs no further permission, and nothing on the phone can be
  reached from the network.
- The camera app of the phone reads the code. It opens `https://grabmux.app/connect`, and Android gives that address to Grabmux,
  because the website names the app ([Android App Links](https://developer.android.com/training/app-links/about)). A test
  version of Grabmux has another signature. There the page opens, and its button leads to the app.
- The key that the PC knows the phone by is in Android's Keystore and cannot be read, not even by Grabmux.
- From the paired device to the end, sending goes on behind other apps and with a dark screen. Android wants a notification for that,
  and it has a button to stop. The service is of the type
  [`connectedDevice`](https://developer.android.com/develop/background-work/services/fgs/service-types), which has no limit of hours and
  needs no question. If Android does not let it begin, the screen stays on while videos are moving.
- While the phone shows a code, its screen stays on, because the code ends with a dark one.

## A proxy (GM-202)

- "Same as the phone" is the proxy that the user set for the Wi-Fi in Android's settings. Android passes it on to each app.
- Where a network has a script that chooses the proxy (PAC), Android runs it itself and gives the apps a local address, which
  works like any other proxy.
- The app's own requests, also the pictures, go through `Internet.kt`. yt-dlp gets the address in its environment, as on
  Windows.

## The date of a file (GM-165)

The day a video was published can be the date of its file only in Downloads. Android lets an app reach
its own files there by their path
([Android: access media files](https://developer.android.com/training/data-storage/shared/media#direct-file-paths)).
Virtual Android 10 and 16 phones both kept the date. In a folder that the user chose, there is only the
address of the file, and no way to change its date. The file then has the day of the download, and
Settings says so.

## Rules that stay

- Nothing is converted unless the user chooses something that needs it, and FFprobe checks every
  finished file.
- One download runs at a time.
- Only public videos. Published versions save single videos and Shorts of YouTube. Private,
  members-only, purchased and copy-protected videos stay out for good.
- No server, no account. Grabmux sends nothing about how you use it unless you say yes.
  Besides the sites of the videos, the app contacts only what [security.md](../security.md#network-contacts) names.
- YouTube's bot check can stop a download on a phone too. Grabmux cannot prevent this and never
  claims to. It keeps the video and reminds the user later, with an alarm of Android that shows a
  notification also when Grabmux is closed. The alarm need not be exact, so it needs no permission. To
  try now, it suggests a change between Wi-Fi and mobile data, and says that this can cost money.
- Updates of yt-dlp come only from its official releases, or from its official preview versions if the
  user chooses them, and must match their checksum.

## Decisions

The owner asked on 2026-12-25 to use the recommended answer whenever a question comes up.

| Question                                   | Answer                                                                                                                                                                        |
| ------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Kotlin or React Native?                    | React Native with Expo. The owner decided. Only what React Native cannot do is in Kotlin                                                                                      |
| One repository or two?                     | One. The owner decided                                                                                                                                                        |
| App ID                                     | `app.grabmux`, like the address of the website. Test builds are `app.grabmux.dev`, so both can be on one phone                                                                |
| Ready-made engine library or own programs? | Own ones. The library `youtubedl-android` has not changed since November 2025, its FFmpeg has GPL parts and its updates have no checksum. The desktop app allows none of this |
| JavaScript program for yt-dlp              | QuickJS instead of Deno, because Deno has no version for Android                                                                                                              |
| Where does the backend run?                | In the app's own JavaScript, with the code of the desktop app. A foreground service keeps it running                                                                          |
| When is the app drawn?                     | Only once Android has given its window a size. React Native 0.88 begins earlier, and then lost half of the page now and then (`MeasuredDelegate.kt`, GM-590)                  |
