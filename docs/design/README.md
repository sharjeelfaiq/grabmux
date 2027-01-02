# Grabmux design

Status: the owner chose this design on 2026-12-25 (GM-139). It replaces the one of GM-064 and is the
same in both apps. The pictures show the real apps with sample data. Windows adds its three buttons at
the top right. The video pictures are from NASA.

| Screen      | PC, light                              | PC, dark                             | Phone, light                              | Phone, dark                             |
| ----------- | -------------------------------------- | ------------------------------------ | ----------------------------------------- | --------------------------------------- |
| First start | [light](new/pc-light-first.webp)       | [dark](new/pc-dark-first.webp)       | [light](new/phone-light-first.webp)       | [dark](new/phone-dark-first.webp)       |
| Home        | [light](new/pc-light-home.webp)        | [dark](new/pc-dark-home.webp)        | [light](new/phone-light-home.webp)        | [dark](new/phone-dark-home.webp)        |
| Choose      | [light](new/pc-light-video.webp)       | [dark](new/pc-dark-video.webp)       | [light](new/phone-light-video.webp)       | [dark](new/phone-dark-video.webp)       |
| Downloading | [light](new/pc-light-downloading.webp) | [dark](new/pc-dark-downloading.webp) | [light](new/phone-light-downloading.webp) | [dark](new/phone-dark-downloading.webp) |
| Settings    | [light](new/pc-light-settings.webp)    | [dark](new/pc-dark-settings.webp)    | [light](new/phone-light-settings.webp)    | [dark](new/phone-dark-settings.webp)    |
| Problem     | [light](new/pc-light-problem.webp)     | [dark](new/pc-dark-problem.webp)     | [light](new/phone-light-problem.webp)     | [dark](new/phone-dark-problem.webp)     |

The six pictures in `pictures/` show the design before this one, up to Windows 1.5.0. Only the tests of the
website use them, because they also build it with old releases.

## The idea

The owner found the first version of this design crowded, above all its layout, and approved a calmer
one on 2026-12-26 (GM-261 to GM-272). Both apps have the same parts, words and order, and each has the
arrangement of its device.

- Saved, Statuses and Downloading are parts beside each other. On a phone they are in a bar at the
  bottom, and Statuses is there only with WhatsApp. The app opens with Saved. What the user starts
  opens Downloading.
- The yellow Paste button stands in the bar after the parts, where a thumb reaches it. It reads the copied link at
  once. Without one it opens the field for links and words, as Search does.
- The newest video is large, from edge to edge. The others are two beside each other, or more where
  there is room. Below a picture stand the title and one line with the day and the size.
- Three dots open everything else that can be done with a video. Every way to give it to somebody is behind one line there, Send.
- On a video that is watched, Favourite, Share (Show in folder on Windows), Collections and Options stand on
  the lower right, on dark circles. Nothing else is there: no numbers, no comments, and nothing that flies.
- A small heart stands on the picture of a favourite. Nothing else is added to the pictures.
- Lists that are seldom looked at, like Planned, are one line with a number and open a page. Following is always
  there, also with nothing in it, because nobody looks for what they have never seen.
- A link opens a panel above the page, so the page never changes while the user chooses.
- On Windows the parts, the field for links and words, and Settings are in the title bar, on every
  page. Statuses is not there, because WhatsApp for Windows keeps them locked. While something is being
  saved, "Downloading" says how far it is.
- What the wide window has room for stands beside each other there. Saved has its newest video twice as
  large within the others. Downloading has what is saved now on the left, and what comes next with the
  lists on the right. In a narrow window they are below each other.
- One field takes a link, several links and words. Words look through the saved videos at once. YouTube
  is asked only after a press.
- The best quality is chosen already. Pasting a link and pressing Download is enough.
- A link that another app shares opens a smaller panel above that app on the phone (GM-332). One line runs from the sound to the
  best picture, and a finger stops only where the video has something. After Download the same button fills up.
- The panel of a video shows its picture, its title, the qualities as a list with their sizes, and the
  button. Everything else is behind the line "Options", which says what is chosen there: one line for
  each choice, and a page behind each line. New choices for one video belong there.
- A choice that a video or a site does not offer is not shown.
- Settings has five groups: Saving, Internet, App, Lists and Help. Each setting is one line with its name
  and what is chosen, on the phone below the name. A press opens the choices with their explanation, and a switch works in the
  line itself. What belongs together is behind one line. A new setting goes into one of the groups.
- The page Apps looks the same in both: the phone app, then the Windows app with Terminal and AI apps below it. Neither app advertises
  the other one anywhere else.
- The phone has all groups on one page, and a line opens a page. Windows has the groups on the left and
  shows one, and its lines unfold in place, as in the settings of Windows 11. The lists on Downloading,
  like Planned, unfold there in the same way.
- A message says what happened and what to do next. The log and the report are one press deeper.
- [functions.md](functions.md) says where each function is, and which tests use it there.

## Logo

Two lines join into one, because Grabmux takes the video and the sound and merges them
into one file. It does not use YouTube's name, logo or colours. File: [logo.svg](logo.svg). Until
something was saved, the same lines fill the empty part of the page.

`desktop/build/icon.ico` has the same drawing in nine sizes, for Windows and the installer. At 16
pixels its outer lines are half a pixel further out, so that they stay sharp. If the logo changes,
`mobile/scripts/icons/draw.cjs` makes the icons of both apps again.

Android can give all icons the colours of the phone (GM-478). It keeps only how strong each point is, so the icon has a drawing of
its own for this, where one of the two lines is paler. Both have a contrast of 3 to 1 on Android's grounds, light and dark. The
drawing is 48 of 108 high, the least that Google asks for
([source](https://developer.android.com/develop/ui/views/launch/icon_design_adaptive)). A phone that ignores the paler line shows
the usual logo. The lines of the held icon have the icons of the app on a yellow ground, which Android cuts to its own shape. The
same script makes them.

## Type

Google Sans for everything, in both apps: it has the letters of Urdu, Hindi, Vietnamese, Russian and Greek in one design, so the
title of a video looks right in nearly every language (GM-519). The owner chose it on 2026-12-29 from three typefaces. It looks
close to Figtree, the one before, which drew some Vietnamese letters wrongly. Japanese, Chinese and Korean letters come from the
system.

- It has the [SIL Open Font License](https://github.com/google/fonts/tree/main/ofl/googlesans) and is part of the apps, so it looks
  the same on every device. Nothing is loaded from Google.
- Its name is a [trademark of Google](https://github.com/google/fonts/blob/main/ofl/googlesans/TRADEMARKS.md). So it is named only
  where the licences are, and never in advertising.
- `shared/scripts/make-fonts.py` makes all files from version 14.000: one file for each weight in `mobile/assets/fonts`, and one
  for each group of letters in `shared/fonts` for Windows. It takes out Google's logo, which the font would draw for the
  word google_logo in a title.
- The three files of the phone have 1.1 MB, and 0.5 MB when packed (before: 0.2 and 0.1 MB). The seven of Windows have 0.3 MB
  (before: 0.03 MB), and only those are loaded whose letters are in view.
- Letters up to 17 have a form of their own for small sizes. Windows uses it by itself. On the phone all letters have this form.
- Digits that change while somebody looks have equal widths (`tabular-nums`), so nothing beside them moves.
- The lines of a heading are about equally long, so that no single word stands alone on the last one. Titles of videos are not,
  because they are cut after two or three lines (GM-643).
- A line with Urdu, Hindi, Thai or Vietnamese is higher than one in English: 1.2 times on the phone, and 1.6 times the size of the
  letters in the titles of Windows. The highest letter with its signs needs 1.11 times the size above the line, and the deepest
  0.46 times below it. Titles in Urdu or Arabic begin at the right.

The sizes are few, so that the same thing has the same size on every page (GM-451). Weight tells what is important, as in
[Google's scale](https://m3.material.io/styles/typography/type-scale-tokens): 400 for text, 600 for names, 700 for
headings. The first number is the size and the second one the height of the line. Android makes all of them larger when the
user wants that, and Windows does it with its zoom.

| Name    | Windows             | Android | Used for                                            |
| ------- | ------------------- | ------- | --------------------------------------------------- |
| Label   | `13` as `text-xs`   | `12/16` | Words on a picture and in the bar                   |
| Small   | `14` as `text-sm`   | `14/20` | What stands below a name                            |
| Tile    | -                   | `15/20` | Titles below small pictures. Windows has Normal     |
| Normal  | `15` as `text-base` | `16/22` | Text, names and buttons                             |
| Large   | `18` as `text-lg`   | `19/25` | The title of a large picture                        |
| Heading | `20` as `text-xl`   | `22/28` | Panels, questions and groups                        |
| Page    | `26` as `text-2xl`  | `24/32` | The name of a page                                  |
| Number  | `40` as `text-4xl`  | `44/54` | The percentage on Windows, and the digits of a pair |
| Start   | `52` as `text-5xl`  | `32/40` | The first page, and on the phone the three parts    |

## Colours

Grabmux follows the light or dark setting of the device. Settings can choose one of them.

| Name        | Light     | Dark      | Used for                                   |
| ----------- | --------- | --------- | ------------------------------------------ |
| Foreground  | `#121512` | `#f4f6f2` | Text, and the ground of what is chosen     |
| Muted text  | `#565e58` | `#a9b1ab` | Secondary text                             |
| Background  | `#ffffff` | `#0e100f` | The page                                   |
| Card        | `#ffffff` | `#181b19` | Panels above the page                      |
| Muted       | `#eff1ed` | `#262a27` | What can be pressed                        |
| Ground      | `#eff1ed` | `#181b19` | Behind groups of rows, and the phone's bar |
| Row         | `#ffffff` | `#262a27` | A row of a group                           |
| Row pressed | `#e6e9e4` | `#343935` | The same while pointed at, and titles      |
| Chosen      | `#ffe7a3` | `#4d3d0a` | What is chosen in a group or a bar         |
| Border      | `#dfe3dc` | `#2f3431` | Lines between parts                        |
| Track       | `#6b736c` | `#565e58` | What is still missing on a progress line   |
| Input       | `#7a827b` | `#737c76` | Borders of fields                          |
| Primary     | `#ffc629` | `#ffc629` | The main button, progress and the logo     |
| Mark        | `#121512` | `#ffc629` | A switch, tick or radio mark that is on    |
| Destructive | `#a3261b` | `#ff9d90` | Problems                                   |
| Success     | `#1e6b43` | `#84d6a8` | A finished download                        |
| Ring        | `#0a5bd3` | `#8bbcff` | Outline of the control in keyboard use     |

- The colours are in `desktop/src/renderer/src/styles.css`. The ones that Windows needs for the title
  bar are also in `desktop/src/main/window/window-colours.ts`, and those of the phone in
  `mobile/src/ui/colours.ts`. Tests compare them.
- Text has a contrast of at least 4.5 to 1 in both themes, and borders of fields 3 to 1. A
  test checks this.
- Text on yellow is always `#121512`. Yellow never carries meaning alone.
- The phone can take the colours of its wallpaper instead (GM-479). Then every colour above has a tone of Android that is about as
  bright, except Destructive, Success, Ring and the logo. `coloursFrom` in `mobile/src/ui/colours.ts` says which one.
- Rows that belong together stand on Ground, as in Google's apps ([source](https://m3.material.io/styles/color/roles)). So a
  group is seen without lines and boxes. A group never stands inside another one.

## Motion

The owner asked for it on 2026-12-26 (GM-251 to GM-258). Motion helps people understand where something
came from and where it went. It is never a game or a decoration: nothing celebrates, and what explains nothing stays
still. Since GM-451, place and shape move with Google's springs
([source](https://m3.material.io/styles/motion/overview/specs)):

| Spring | Damping | Stiffness | Goes past its place | Used for                                                                                |
| ------ | ------- | --------- | ------------------- | --------------------------------------------------------------------------------------- |
| Press  | `0.6`   | `800`     | By 9.5%             | A small part that is pressed or chosen, like the knob of a switch, in both              |
| Page   | `0.9`   | `700`     | No, it ends there   | Pages, panels, questions, pictures, rows and the mark in the bar, on Android. In 234 ms |

Only Press may go past its place, and by less than a tenth. Pages, panels, pictures, colours and words never do. On Windows
Press is a curve of 21 points in `motion.css`, which a test calculates again. Everything else there keeps the times below.

On Android these springs move what a finger lets go of, pages, panels, pictures and rows since GM-475. Times are for colours
and for what appears or goes, and for the few places named below:

- What a finger lets go of goes on as fast as the finger was: a page, a panel, a waiting video, the line of a sound. A finger
  that has stood still before it went counts as slow.
- A page, a panel or the line that still moves stops as soon as a finger touches it, and goes along with it, also a panel
  that is just coming up. A finger that only touches it lets it go on to where it went. A page that opens comes only 24 from
  the side, and can be pulled at once. A row lies in its place before a finger has held it long enough to pick it up again.
- `mobile/src/ui/motion.ts` has both springs. `Spring.kt` calculates the same one for `SwipeAway.kt`, because Android itself moves
  what a finger pulls. Rows that give way to news still glide with Long, because Android's own layout motion has no such spring. The line of a
  download glides evenly to its next percentage, and Android itself moves the parts beside each other and the videos below
  each other.

The same action moves in the same way in both apps, and each app has the times and curves or springs of its system:
Microsoft's Fluent on Windows and Google's Material on Android.

| Name  | Windows            | Android         | Used for                                         |
| ----- | ------------------ | --------------- | ------------------------------------------------ |
| Fade  | `83 ms`            | `100 ms`        | Colours, and what only appears                   |
| Short | `167 ms`           | `200 ms`        | Small things, and everything that leaves         |
| Long  | `250 ms`           | `300 ms`        | What crosses a large part of the window          |
| Comes | `0, 0, 0, 1`       | The spring Page | The curve of what comes or leaves: fast at first |
| Moves | `0.55, 0.55, 0, 1` | The spring Page | The curve of what goes from one place to another |

| What happens                    | Windows                                                | Android                                                              |
| ------------------------------- | ------------------------------------------------------ | -------------------------------------------------------------------- |
| A panel opens and closes        | From the right edge, where it lies                     | From the bottom edge, and it fades away                              |
| A step inside a panel, a page   | From the right, and from the left back                 | The same                                                             |
| A question                      | Appears in the middle                                  | The same                                                             |
| A row is added, moved, removed  | Appears, and the others glide                          | The same                                                             |
| News, more rows, more choices   | Unfold or appear, and the rest gives way               | The same                                                             |
| A waiting video is dragged      | It follows the mouse, and the others glide away for it | It follows the finger, and the others glide away for it              |
| A download or a reading goes on | The line glides, or runs without an end                | The line glides, and a sign turns while Grabmux waits                |
| Another video while watching    | Comes a short way from below or above                  | The pages follow the finger                                          |
| A saved video opens and closes  | Its picture grows, and goes back                       | The same                                                             |
| A video is started or saved     | Its picture goes to its next place                     | The same                                                             |
| Another part of the app         | Changes at once                                        | The pages follow the finger, and a press on the bar changes at once  |
| Back by a swipe                 | Has none                                               | The page follows the finger, and the one before lies still behind it |
| A panel closes by a pull        | Has none                                               | It follows the finger, and the page around it becomes lighter        |
| A switch, a loaded picture      | The knob springs, and the picture appears              | The same                                                             |
| A press                         | The colour is there at once, the corners spring        | The colour is there at once, and goes softly                         |

### Progress and waiting on the phone

Since GM-465 ([line](https://m3.material.io/components/progress-indicators/specs),
[sign](https://m3.material.io/components/loading-indicator/specs)). The parts are in `mobile/src/ui/progress/`.

- A line is 4 high, and 8 on the page that is about it. What is missing has the colour Track, on which yellow has more than 3
  to 1, so the place where the yellow ends is seen in sunlight too. Between both are 4, and a small yellow point marks the end.
- The line is always flat. Google's wave was tried twice and left out, because downloads got slower with it
  ([numbers](../android/speed.md#motion-during-a-download)). A recording has no end, so its whole line is yellow.
- While nobody knows how much is done, the sign for waiting stands in the place of the number.
- The sign is a dark shape on a yellow circle of 48. Every 650 ms it becomes the next of seven shapes, and it turns meanwhile.
  Its spring goes a little past the new shape, as Google's does. Words beside or below it say what Grabmux waits for.
- For the first 200 ms of a wait, the sign and its words are not seen, because most answers of the phone are there by then.
- At most one thing on a screen moves by itself. The sign stands still below a panel, a question or another page.
- With less motion the sign stands still.
- How far a long video was watched stands on its picture as a yellow line on a dark one.

### What moves

- The values are in `desktop/src/renderer/src/motion.css` and `mobile/src/ui/motion.ts`. Tests compare
  them with this table.
- When the device asks for less motion, nothing moves. On Windows that is "Animation effects", and on
  Android "Remove animations".
- A motion never holds anything up. The app does its work first, and a press counts while something moves.
- On Android everything that can be pressed answers at once, and only its release is soft. See [A press](#a-press).
- The picture of a saved video grows from its place into the middle, with Long and Moves or the spring Page, while the page
  becomes black (GM-307). The video takes over at its first picture. Closing goes the other way, to the video that was watched last, and the
  list is scrolled to it. The picture is never stretched. Without a picture, or when it is out of view, the page only fades.
- The picture of a video goes with it, in the same way (GM-309): from its panel to the top of Downloading or to its row in
  the queue, from the row to the top when its turn comes, and from there into the line "Saved and checked". It moves only if
  both places are in view. Nothing moves for a download that failed, on another page, or behind a panel that is open.
- A small point beside Saved, in the colour of the words, says that something was saved since Saved was open. A screen reader
  says how many. It is there without motion too, and goes when Saved is opened.
- These stay still: what is pointed at, problems, words and numbers, and the page while it scrolls.
- Only the place and the transparency move, and colours change, because the graphics chip can do that
  without slowing a download.

## Touches

Everything that a finger or a mouse can do besides a plain press and scrolling (GM-306). In one place a touch means one thing,
and there is always a second way with a button or a key, for people who cannot do it or do not know it.
`shared/tests/touches.test.ts` fails when the code has a touch that is not here.

| Where                          | On Android                           | On Windows                           | What it does                                               | Second way                                                       | In the code                                               |
| ------------------------------ | ------------------------------------ | ------------------------------------ | ---------------------------------------------------------- | ---------------------------------------------------------------- | --------------------------------------------------------- |
| Saved, Statuses, Downloading   | Swipe to the side                    | -                                    | Goes to the part beside it                                 | The bar, and on Windows the title bar                            | `mobile/src/pages/bar/bar-parts.tsx`                      |
| A page above them              | Swipe to the right                   | -                                    | Goes one step back                                         | The Back button, and Android's own                               | `mobile/src/pages/page-stack.tsx`                         |
| A panel                        | Pull down                            | -                                    | Closes it                                                  | Close, a press beside it, and on Windows Escape                  | `mobile/src/ui/above/sheet-room.tsx`                      |
| Quality of a shared link       | Drag along the line, or press a word | -                                    | Chooses a quality of the video                             | A screen reader makes it higher or lower, and More has the list  | `mobile/src/pages/share/quality-line.tsx`                 |
| A saved picture                | Hold                                 | -                                    | Chooses it, or takes it out                                | Select in the three dots, and then every picture is a tick       | `mobile/src/features/saved/choosing.tsx`                  |
| The same picture               | -                                    | Click with Ctrl or Shift, and Ctrl+A | Chooses it, all up to it, or all                           | Select in the three dots, and All in the dark line               | `desktop/src/renderer/src/features/saved/choosing.tsx`    |
| Several pictures or statuses   | Hold, then drag                      | -                                    | Chooses all on the way, or takes them out                  | A press on each one, and All in the dark line                    | `mobile/src/features/saved/drag-choice.tsx`               |
| A picture under Saved          | -                                    | Drag into another program            | Gives the file to that program, or all chosen ones         | Show in folder, and on Android Send, Share                       | `desktop/src/renderer/src/features/saved/saved-tile.tsx`  |
| One file of a video with parts | -                                    | Drag into another program            | Gives the file to that program                             | Show in folder, and on Android Share                             | `desktop/src/renderer/src/features/saved/saved-files.tsx` |
| Saved and Statuses, when long  | Drag the handle at the edge          | The scroll bar                       | Goes quickly through the page                              | Scrolling, a press on the open part, and on Windows Home and End | `mobile/src/features/saved/scroll-handle.tsx`             |
| A waiting video or a list      | Hold, then drag                      | -                                    | Puts it to another place in the queue                      | Four entries in the three dots                                   | `mobile/src/features/queue/reorder.tsx`                   |
| The same row                   | -                                    | Drag                                 | As in the line above                                       | As in the line above                                             | `desktop/src/renderer/src/features/queue/reorder.tsx`     |
| The window                     | -                                    | Drop a link                          | Shows its video, as a pasted one                           | The field for a link, and Paste                                  | `desktop/src/renderer/src/features/sites/drop-file.tsx`   |
| Every page, panel and menu     | -                                    | The back button of a mouse           | Goes one step back                                         | The Back button, Alt with the left arrow, and Escape             | `desktop/src/renderer/src/features/app/go-back.ts`        |
| The window                     | -                                    | Drop a text file                     | Shows the links in it                                      | Open a file with links                                           | `desktop/src/renderer/src/features/sites/drop-file.tsx`   |
| A saved or waiting video       | -                                    | Right click                          | Opens its menu at the mouse                                | The three dots, Shift with F10, and the key for menus            | `desktop/src/renderer/src/ui/menus/right-click.ts`        |
| Several chosen videos          | -                                    | Right click                          | Offers what can be done with all of them                   | The dark line, Shift with F10, and the key for menus             | `desktop/src/renderer/src/features/saved/choosing.tsx`    |
| A field, and marked words      | -                                    | Right click                          | Opens Windows' own menu with Cut, Copy, Paste, Select all  | Ctrl with X, C, V and A                                          | `desktop/src/main/window/text-menu.ts`                    |
| A name in the bar              | Hold                                 | -                                    | Shows it in full size, when the text of the phone is large | A screen reader says it, and the page has it as its title        | `mobile/src/pages/bar/held-name.tsx`                      |
| A status                       | Hold                                 | -                                    | Chooses it, or takes it out                                | The tick on its picture                                          | `mobile/src/features/statuses/status-tiles.tsx`           |
| A video while watching         | Tap                                  | Click                                | Pauses and plays                                           | The space bar, and the button of a headset or a screen reader    | `mobile/src/features/watch/saved-video.tsx`               |
| Its edges, while it plays      | Tap                                  | -                                    | Brings the title and the buttons back                      | A pause, the arrow keys of a keyboard, a swipe to another one    | `mobile/src/features/watch/saved-video.tsx`               |
| Its left or right side         | Hold                                 | Hold                                 | Plays twice as fast until let go                           | Speed in Options                                                 | `mobile/src/features/watch/saved-video.tsx`               |
| A video or photo in it         | Tap twice                            | -                                    | Marks a favourite, and never takes one back                | Favourite at the side, Options, a screen reader, and the key H   | `mobile/src/features/watch/saved-video.tsx`               |
| A video while watching         | Two fingers apart or together        | -                                    | Fills the screen, or shows the whole picture               | Fill the screen in Options                                       | `mobile/src/features/watch/pinch.tsx`                     |
| Its middle                     | Hold                                 | Right click                          | Opens Options                                              | The three dots                                                   | `mobile/src/features/watch/saved-video.tsx`               |
| A photo while watching         | Hold                                 | Right click                          | Opens Options                                              | The three dots                                                   | `mobile/src/features/watch/saved-photo.tsx`               |
| The page Watch                 | Swipe up or down                     | Wheel                                | Goes to the next one, or back                              | Arrow keys, a screen reader, and on Windows two buttons          | `mobile/src/pages/watch-page.tsx`                         |
| The same page                  | -                                    | Hold, wheel and right click          | As in the four lines above                                 | As in the four lines above                                       | `desktop/src/renderer/src/pages/watch-page.tsx`           |
| A video while watching         | -                                    | Double click                         | Shows it on the whole screen, or in the window             | Whole screen in Options, and the keys F and F11                  | `desktop/src/renderer/src/pages/watch-page.tsx`           |
| The line of a video or a sound | Drag                                 | Drag                                 | Moves to another place in it                               | A press on the line, arrow keys, a screen reader                 | `mobile/src/features/watch/position-line.tsx`             |
| The line of a playing sound    | Pull up                              | -                                    | Opens its large view                                       | A press on the line                                              | `mobile/src/features/listen/listen-line.tsx`              |
| The same line                  | Swipe to the side                    | -                                    | Plays the next one, or the one before                      | Two buttons in the large view                                    | `mobile/src/features/listen/listen-line.tsx`              |
| The large view of a sound      | Touch it while it moves              | -                                    | Stops it, and it goes along with the finger                | Close, and it takes less than a quarter of a second              | `mobile/src/features/listen/player-way.ts`                |
| The part of a video to save    | Drag one of its ends                 | Drag one of its ends                 | Chooses where the part begins                              | The fields for the times                                         | `mobile/src/features/parts/part-range.tsx`                |

A phone answers with one light tap in these moments only, and Windows has nothing like it:

- Holding has begun something: choosing, playing twice as fast, or Options.
- Letting go of a swipe or a pull would count from here on.
- Two taps have marked a favourite.
- A row that is held has passed another one, or what is dragged has reached its end. This is the weakest tap that Android has,
  because there may be many.

Buttons, typing, scrolling, progress and finished downloads stay silent for the hand. The tap is Android's own feedback for
touches. So it needs no permission, and whoever has switched it off in the settings of the phone feels nothing. Grabmux has no
setting of its own for it. The code is `Feeling.kt`.

How far, how fast and how long a finger has to go is in `mobile/src/ui/motion.ts`. What follows the finger has no time of its
own. After letting go it moves with the spring Page under [Motion](#motion), without going past its place, and with less motion it is
at its end at once.

## Sound

The owner asked for it on 2026-12-26 (GM-276 to GM-280). A sound tells someone who looks away that
something has ended. It is never a game or a decoration, and there are only two meanings, so that people learn
them. How they sound can be chosen since 2026-12-31 (GM-564, GM-573).

- **Completed** ends on a note where it can rest.
- **Failed** belongs to it and stays open, like a question. It is not an alarm. It is also heard when Grabmux needs
  the user.

Grabmux has five pairs of its own, which the owner liked. They last a second at most, are equally loud, and are made
of recordings of real instruments. In the code, Completed is `saved` and Failed is `needs-you`.

| Pair                | Idea                                                                             |
| ------------------- | -------------------------------------------------------------------------------- |
| Two lines, one note | The logo: two notes come together and become one. For Failed, one opens into two |
| Grab-mux            | The name in two short pops                                                       |
| The catch           | A note falls and is caught. For Failed, it keeps hanging                         |
| The play button     | Three notes for the three corners of the sign                                    |
| In the pocket       | Quicker and quicker, and then it lands, like a download that ends                |

| What happens                                                | Sound     | Why                                                        |
| ----------------------------------------------------------- | --------- | ---------------------------------------------------------- |
| A download or a recording was saved                         | Completed | It can take minutes, and people wait for it                |
| The whole queue was saved                                   | Completed | Once at the end, and not for each video                    |
| A download was not saved                                    | Failed    | Otherwise nobody notices until they look                   |
| The queue ended, and some were not saved                    | Failed    | The message says how many were saved                       |
| The queue stopped                                           | Failed    | A whole night can be lost                                  |
| A planned stream was not recorded                           | Failed    | People rely on it while they do something else             |
| A reminder is due                                           | Failed    | The user asked for it                                      |
| Android lets nothing begin or go on until Grabmux is opened | Failed    | Only the user can open it                                  |
| A followed list needs the user                              | Failed    | Too many new videos, or a bot check. Nothing goes on alone |
| A recording begins                                          | None      | It was planned, and the sound would be heard in the stream |
| Downloads wait, and go on by themselves                     | None      | There is nothing to do                                     |
| The queue pauses at the chosen time                         | None      | The user wanted it                                         |
| A video link was copied                                     | None      | The user has just done it                                  |
| The window went beside the clock                            | None      | The same                                                   |

- These are silent too: pressing, typing, pasting, opening pages, starting, progress, going through saved
  videos, and news about versions. The notification that Android shows while Grabmux works is silent.
- A sound never says something that is not also written on the screen.
- The table is also in `shared/src/facts/app/sounds.ts`, and a new message has to name its line there. A test compares
  both.
- Settings have one switch for both, below Notifications, and no volume of their own (GM-280). Without them, the
  notifications stay.
- **Notification sound** below it opens the list: the five of Grabmux on top, the usual one first and marked, and
  under them all notification sounds of the device by their names. A press plays a sound and chooses it, and stops
  the one before. A sound of the device is one sound and no pair, so it is heard for both, and the list says so.
- `DEFAULT_SOUND` in `shared/src/facts/app/sounds.ts` is the only place with the usual one. Two lines, one note is our
  recommendation, and the owner has not confirmed it by name yet.
- A sound of the device is never copied into Grabmux. The setting has its name, and so has the backup. A device
  without it plays the usual one, and the list says so.
- The device decides first: Do not disturb, Focus, a muted device and the silent mode of a phone always win.
  Nothing is heard in a call or while a video plays in Grabmux, and downloads for a terminal or an AI app
  are silent.
- Windows 11 says whether it wants quiet. Older versions do not, and there the notification comes with the
  usual sound of Windows, which follows Focus assist by itself.
- On Android the sound belongs to a category of notifications, and no app can change the sound of one that is there.
  So `Sounds.kt` makes a new category for each choice, takes over what the user had set for the old one (silence,
  vibration, importance) and removes the old one. A sound that the user has set in Android itself stays until they
  press another one in Grabmux. The list says that too.
- On Windows the list has the files of its folder Media, without the long ones for alarms and calls.
  Windows plays a sound of the app only for apps from its Store
  ([source](https://learn.microsoft.com/en-us/windows/apps/develop/notifications/app-notifications/custom-audio-on-toasts)).
  So its notification is silent, and Grabmux plays the sound itself.
- The files are in `shared/sounds/raw/`. [licences.md](../licences.md) says who recorded what is in them. Windows plays
  them a little more quietly, because its own sounds are quieter than those of phones.

## The website

The owner asked for the look of the apps on 2026-12-26 (GM-247). It replaces the one of GM-077.

https://grabmux.app belongs to the apps: the same logo, colours, typeface, corners and buttons
without a border. It follows the light or dark setting of the visitor.

- Both apps have the same place everywhere: both pictures on the first screen and in each step, one
  half each on the download page, and a comparison line by line. Getting one app or the other is the
  same action, so both buttons are yellow. Until an Android version is published, only Windows is shown.
- Figtree is stored in `website/fonts` with its SIL Open Font License. Titles are large and bold.
- The two joining lines of the logo are the main motif, as on the first screen of the apps. They come
  from the top edge of each page. On the start page they run into the picture of the phone, and they
  explain that picture and sound become one file.
- The start page shows the three steps with the real screens of both apps. The visitor chooses one, as
  between "Video" and "Audio only" in the apps. It needs no script.
- Lists have a name on the left and its meaning on the right.
- The pictures are the real ones of the published versions. Phones get a part of those of the PC.
- No icon sets, no rows of equal cards, no badges and nothing that moves by itself.
- Things change as calmly as in the apps (GM-259, GM-260), with the times of Windows on a computer and
  those of Android on a touch screen. Colours take 83 or 100 ms. What appears takes 167 or 200 ms: the
  chosen step on the start page, and the next page when a link is followed. What two pages share, like the
  header, stays still.
- Nothing flies in while scrolling. When the device asks for less motion, everything changes at once. All
  of it is in `website/src/app/app.css` and needs no script.
- One picture is missing: the real Windows warning about the installer, for the download page. It
  has to be taken on a PC with Windows 11, with nothing private in view. Until then the page
  describes the warning in words. No drawn or copied picture may stand in for it.

## Rules

- The window starts at 1180 by 800 and can shrink to 640 by 440, which fits a small laptop
  screen at 150% scaling. The phone screens fit from 320 dp to a tablet, upright and sideways.
- The window moves with everything in the title bar of Windows that cannot be pressed. Its measures are
  [below](#the-title-bar-of-windows). Below 860 px everything on a page is in one column.
- Buttons have round ends. Other corners: 4 px between the rows of a group, 8 px for words on a picture, 12 px for what else can
  be pressed and for a button while it is pressed, 16 px for pictures,
  groups, notices and the main button of a panel, 28 px for panels and questions. These are steps of
  [Google's scale](https://m3.material.io/styles/shape/corner-radius-scale).
- Icons only for what everybody knows: search, settings, back, close, more, the parts in the bar and the four
  buttons on a video. They
  are Grabmux's own, in `shared/src/ui/common/icons.ts`, and each has a name for screen readers. On Windows the
  name also appears, with its key, while the mouse or the keyboard rests on the button (GM-336). It goes after five
  seconds, and with Escape. Everywhere
  else a word is better. Nothing moves, grows or glows when pointed at. Only colours change. What
  moves otherwise is under [Motion](#motion).
- Grey boxes are for a few choices beside each other and for a second button. A button beside a video or
  a sentence is a plain word.
- One yellow button for the main action of a place, and none where there is no main action.
- In the panel of a video, the save folder and the Download button stay in view at every size.
- The progress is a yellow line that crosses the picture of the video, with the percentage as text. The phone also has it as
  a line below the title, and its bar shows both on the other parts.
- What is seldom needed is behind the three dots.
- A video is shown in one place only: now, next or saved.
- Each error shows one plain message, one next step, and two plain words below them: "What this means", which opens its page
  on the website, and "Log and report".
- A function has its name, its sentence and its place in `shared/src/facts/app/functions.ts`. The page "What Grabmux can do"
  is made from it, so no screen writes a second text about it.

### A press

- A layer in the colour of its words lies over what is pressed, at 10%, as in Google's
  apps ([source](https://m3.material.io/foundations/interaction/states/state-layers)). On a picture it is a grey, which
  makes a bright picture darker and a dark one brighter. The film on the whole screen has none, because it stops or goes on.
- In a long list the layer waits 90 ms, as Android does, so that nothing flickers while a finger scrolls.
- On the phone, what a keyboard has reached has an outline of 2 in Ring: around what has a ground of its own, with a gap of 2, and
  inside a row. On a picture it is white with a dark edge, and on a dark line it has the colour of the page. A
  finger never leaves one ([source](https://www.w3.org/WAI/WCAG22/Understanding/focus-appearance.html)).
- `mobile/src/ui/pressable.tsx` draws both for the whole phone app, and a test finds what goes around it.

### The bar of the phone

- The bar is joined to the left, the right and the lower edge of the screen, like the bars that people know from other apps
  (GM-569, the owner's wish of 2026-12-31). It has the colour Ground and a line of 1 in Border at its top, and no round ends and
  no shadow. The same ground lies behind Android's own line or buttons and beside a camera at the edge.
- The page ends at the bar, so nothing of it shines through. Only the lines for what was removed, chosen or heard lie on the page,
  8 above the bar.
- Saved, Statuses, Downloading and Paste are equally wide. Paste is a button and no part of the app, so it is a yellow block with
  corners of 16 and never has the mark. It is always the last one. From Android 13 on, the system shows what was just copied at
  the beginning of the lower edge for some seconds, over the bar. In the middle, a press on Paste opened Quick Share instead.
- A mark of 56 by 32 in Chosen lies behind the sign of the open part. Android moves it with the finger that swipes, however busy
  the app is. After a press it goes there with the spring Page.
- While a video is downloaded, the other parts show the percentage in place of the arrow, with a line below it. Downloading
  itself shows its arrow, because the page says the same in large letters.
- On a phone held sideways the bar is 48 high, with the name beside the icon, and the mark lies behind both. At most one line
  stands above it: first what was just removed, then what is chosen, then what is heard.

### Wide windows on the phone

The app looks only at the size of its window, so a tablet, an unfolded phone and half of a screen follow the same rules. The
widths are [those of Google's apps](https://developer.android.com/develop/ui/compose/layouts/adaptive/use-window-size-classes).

| Window                                | What changes                                                                                   |
| ------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Less than 600 wide                    | Nothing. This is an upright phone                                                              |
| From 600 wide                         | The parts stand in a column of 96 at the left edge, with Paste at its top, and there is no bar |
| From 840 wide                         | Settings has its groups at the left. Downloading has what runs at the left and the rest beside |
| From 600 wide, but less than 480 high | A phone on its side: the low bar in place of the column, and one column                        |

- A page with one column is at most 680 wide and stands in the middle. Saved, Statuses and a phone on its side use the whole width.
- A change of the window takes nothing away. The page, an open panel, what was typed and the place on the page stay, because the
  same parts are drawn in another order. Settings opens the group that was in view.
- `mobile/src/ui/room.ts` has the widths, and `mobile/tests/unit/app/wide.test.tsx` turns, unfolds and resizes the app.

### Titles on the phone

- A title that stays gets a ground of its own as soon as something lies below it: Ground on the plain page, and Row pressed on a
  page with groups. The line of Android above it gets the same one. Only the colour changes, softly, as in Google's apps
  ([source](https://m3.material.io/components/app-bars/specs)).
- On the three parts the large title scrolls away with the page. After 24 up, a line of 64 with the name, Search and Settings comes
  in from above. It goes after 8 down, and gives its place to the large title at the beginning of the page.
- With a screen reader that line is there for as long as the large title is not. While a finger drags the handle at the
  edge it is away.
- `mobile/src/features/app/title-ground.tsx` and `mobile/src/pages/part-page.tsx` draw them.

### Large text and other languages on the phone

- Android can make all text twice as large. Every text of the app follows, also the one on a picture. Only the names in the bar
  stop at 125%, because four of them stand beside each other. Held by a finger, a name is shown in full size above the bar. A
  heading grows until its longest word fills a line, so no word is broken.
- What stands beside words goes above or below them as soon as they would have less than 95 of the usual width. This holds for the
  picture of a row, a button beside a title and the size of a file. Saved then has one column.
- Buttons grow with their words and go below each other. The foot of a panel scrolls with the rest when it needs almost half of
  the page. A title of two lines gets a third one.
- A title in Urdu or Arabic stands at the right with higher lines.
  Those of Hindi are 1.2 times as high. The first letter of a title decides the side, and what Grabmux itself says stays left.
- `mobile/src/ui/letters.ts` has these rules, and `mobile/src/ui/rows/picture-row.tsx` the row with a picture. A test finds a new
  limit for the size of a text. The preview draws each page at any size, and with `GRABMUX_FAULTS` set, `pictures.cjs` in
  `mobile/tests/preview/` names each word that is cut, broken or covered.

### Groups on the phone

- A page with groups of rows has the toned ground up to the edges of the screen, and each group is a block of rows in Row below its
  small heading. Between the rows is a gap of 2, the block has corners of 16 and each row has corners of 4, as in Google's apps
  ([source](https://m3.material.io/components/lists/specs)). A row that stands alone is a group of one, and no group stands in
  another one.
- A row is 56 high with its name alone, and 72 with one line below it. A pressed row gets corners of 16.
- A switch belongs to the whole row if one short text says what it means. That text stands below the name. If there is more to say, a
  thin line parts the switch from the name, which opens a page.
- A second button or a list to choose from is a step lighter or darker than what it stands on: Muted on the plain page, Row on
  the toned ground and in panels, and 8% of the text colour in a row or a notice.
- Something with buttons of its own, like a channel that is followed, is a group: its title, its facts, then two buttons. More of them
  are behind its three dots.
- What unfolds is the next row of the same group.
- What stays in view at the foot of such a page is a row of its own, and the page fades out above it.
- `mobile/src/ui/rows/group.tsx` draws all of them.
- A video in a row has a picture of 112 by 63 with corners of 12, in every list (`ROW_PICTURE`).
- A waiting video that is held is lifted: it gets a ground of its own with corners of 16 and a soft shadow, 8 larger than the
  row. After letting go it lands with the spring Page.
- Everything that can be pressed or dragged has a target of at least 48, also when its drawing is smaller.

### Groups on Windows

Since GM-487 they are those of the phone, with what a mouse and a wide window need:

- Settings and the pages behind it have the toned ground, with corners of 28 around it and 12 at its sides. On it are blocks of rows in
  Row: 2 between the rows, 12 between the blocks, corners of 16 around a block and of 4 at each row. A page without that ground, and
  a panel, have rows in Muted.
- What belongs together is one block. Blocks have no names, so no word of Settings changed for them.
- A row is 52 high, its name at the left and what is chosen at the right, as in the settings of Windows.
- What unfolds are the next rows of the same block. An open line has corners of 16 around itself and these rows, and its arrow points up.
- An arrow down unfolds, an arrow to the right opens a page or a panel, and one that points outwards opens the browser or another
  program.
- In a line with a switch, a thin line parts the switch from the arrow. The words unfold what it means, and only the switch switches.
- What can be pressed in a row has 8% of the text colour, and 14% while it is pointed at. `on-row` in
  `desktop/src/renderer/src/styles.css` does this.
- The line of the keyboard is inside a row, because the block cuts off what lies around it.
- `desktop/src/renderer/src/ui/rows/block.tsx` draws all of them.
- A video in a row has the same three parts in every list, since GM-493: a picture of 112 by 63 with corners of 8, its title and
  one line of facts, with 12 between them. In the menu below the link field and in the line for listening the picture is 64 by 36.
  A long title is cut after two lines, and pointing at it shows all of it. `desktop/src/renderer/src/ui/rows/video-parts.tsx` draws them.

### Window sizes on Windows

Decided in GM-488. The smallest window is 640 by 440, and at 200% zoom a page in it has only 320 by 220:

| Width of the page | What changes                                                                                                                                                                           |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Below 480         | The field for a link has a line of its own below the title bar, but not while a video is watched. A panel fills the window below the buttons of Windows. A value stands below its name |
| Below 600         | The parts of Settings stand above the lines. The bar for chosen videos keeps All and Cancel, and its menu has the rest                                                                 |
| Below 620         | Icons stand in place of Saved and Downloading in the title bar                                                                                                                         |
| Wide              | Settings and pages with text stand in the middle, with a column of at most 720. Downloading is at most 1100 wide. Saved uses the whole width                                           |

- Below a height of 400 nothing in a panel keeps its place: Download and the folder scroll with the rest. The buttons on a video stand
  in one row above its position.
- In a window of another width the same video or line stays at the upper edge, also in a list of thousands.
- `slim`, `narrow`, `low` and `short` in `desktop/src/renderer/src/styles.css` are these limits.
- `desktop/tests/window/sizes.spec.ts` goes through the pages at six sizes and finds what is covered or cut off.

### Buttons on Windows

They follow those of the phone since GM-483, and are lower, because a mouse hits better than a finger.

| Size  | Height | At its sides | Used for                                |
| ----- | ------ | ------------ | --------------------------------------- |
| Large | 48     | 24           | The main button of a panel              |
| Usual | 40     | 16           | All others, also those with only a sign |
| Small | 36     | 12           | In menus, and in boxes with news        |

- Fields and lists to choose from are 40 high too. In a box with news its class makes the buttons lower.
- A pressed button gets corners of 12 with the spring Press. With "Animation effects" off, the corners change at once.
- A button that cannot be pressed now looks as on the phone: a ground of 10% and words of 38% of the text colour.
- A sign that is on, like Settings on its page, a favourite or a changed order, has a round ground in Chosen.
- An underlined word leads to a page or to the browser. What changes something here is a word without a line, and has a ground
  while the mouse is on it.
- In the panel of a video only Download is yellow. Done on the pages behind Options is grey.
- With a touch screen everything that can be pressed answers in 48 by 48, also where less is drawn, and the lines of a menu
  are 48 high ([source](https://learn.microsoft.com/windows/apps/design/input/guidelines-for-targeting)).
- The line for the keyboard is 2 in Ring with 1 in the colour of the page inside, on yellow and on pictures too. It is written once,
  in `desktop/src/renderer/src/styles.css`, as are the press and the target of a finger.

### The title bar of Windows

Where Google and Microsoft differ about the edge of the window, Microsoft counts
([source](https://learn.microsoft.com/windows/apps/design/basics/titlebar-design)). Since GM-486:

- It is 48 high, and the three buttons of Windows fill it. The parts, the field and Paste are 40.
- The field has round ends, and a button inside that empties it while there is something in it. In a very short field the words need
  that room more.
- The parts keep their names in the smallest window, 640 wide, and the field gets shorter instead. Only below 620, in a window that is
  enlarged, icons stand in their place. They say their name while the pointer or the keyboard is on them.
- While another window is in front, the logo, the parts and Settings have 70% of their colour, as in Windows' own apps. The field and
  Paste stay as they are, because whoever copies a link in another window comes back for them.
- Below the field, what was saved and the search are two groups with 2 between them. The list is at least 344 wide, so it can be wider than
  the field, and always stays inside the window.

### What is open or chosen on Windows

One look for each of the two since GM-484, as on the phone:

- Where somebody is, like Saved in the title bar or App in Settings, has a round ground in Chosen.
- One of two to five short choices is a row of buttons that touch each other: 40 high, 2 apart, with inner corners of 8, or 4 while
  pressed. The chosen one is round at both ends and has the opposite colour of the page. They are never on two lines.
  `desktop/src/renderer/src/ui/connected.tsx` measures whether they fit. Otherwise each one is a row with a radio mark, and it is a
  line again as soon as there is room.
- A chosen row has two signs: the ground Chosen, and a tick or a radio mark in Mark. A chosen picture has a frame in Mark, with a line
  in the colour of the page inside it, and a tick. In Mark, thin signs have more than 3 to 1 on white and on black, which yellow
  has not.
- Collections and presets are chips: 32 high, with a line around them and corners of 12. The chosen one is round and has the ground
  Chosen and a tick. The collections stay on one line, which can be scrolled.
- How far a video was watched is a yellow line on a dark one, so that it is seen on a white picture too.

### Switches, ticks and fields on Windows

Since GM-485 they are those of [the phone](#switches-ticks-and-radio-buttons-on-the-phone), with these differences:

- A switch has the same three sizes of its knob: 16 off, 24 on, 28 while it is pressed. Off, it has a line and no ground.
- Ticks and radio marks are 20, because a mouse hits better than a finger, and the whole row can be pressed. While the pointer is over
  the row, a round ground of 40 lies around the mark: 8% of the text colour, or 12% while it is pressed.
- Fields and lists to choose from are 40 high with corners of 12 and a line in Input. The name stands above them and stays there.
- A mistake stands directly below its field, which gets a line in Destructive. A screen reader says it with the field. `Field` in
  `desktop/src/renderer/src/ui/text-field.tsx` does all of this. Of two fields side by side, only the wrong one says something, in
  both apps.
- The opened list is that of Windows, because it has its keys, screen readers and contrast themes already.

### Buttons on the phone

Their ends are round, as in Google's apps ([source](https://m3.material.io/components/buttons/specs)). Those on
Windows are [described above](#buttons-on-windows).

| Size  | Height | At its sides | Pressed corners | Used for                                       |
| ----- | ------ | ------------ | --------------- | ---------------------------------------------- |
| Large | 56     | 24           | 16              | The main button of a panel                     |
| Usual | 48     | 20           | 12              | All others                                     |
| Small | 40     | 16           | 12              | Beside a heading or in a row. Its target is 48 |

- A pressed button gets smaller corners with the spring Press, and springs back when it is let go. With less motion only its
  colour answers.
- A button that cannot be pressed now has a ground of 10% and words of 38% of the text colour, so nobody takes it for another one.
- A button that has only its words begins where the text around it begins.
- An icon button that has something chosen behind it, like the order of Saved, has a round ground in Chosen.

### One of a few, and filters, on the phone

- Two to five short choices are buttons that touch each other, as in Google's apps
  ([source](https://m3.material.io/components/button-groups/specs)): 40 high in a target of 48, with 2 between them. The group is round
  at both ends, and its inner corners are 8, or 4 while pressed. The chosen one is round at both ends and has the opposite colour of the
  page. Its shape changes with the spring Press, and the others stay where they are.
- They never go into a second line. Where the words do not fit, also with large text, each choice is a row with a radio mark, and more
  than five always are. `mobile/src/ui/connected.tsx` measures this.
- Collections, the filters of Statuses and presets are chips ([source](https://m3.material.io/components/chips/specs)): 32 high in a
  target of 48, with a line around them and corners of 12. The chosen one is round, has the colour Chosen and a tick.
- Chips go into a second line. What needs a third one is behind a chip that says how many more there are, and the chosen one is always in
  view.
- What only does something, like All and None in a list, is a small button and no chip.

### Switches, ticks and radio buttons on the phone

- A switch is 52 by 32 ([source](https://m3.material.io/components/switch/specs)). When it is off, it has a line around it and
  its knob is 16. When it is on, it is filled and its knob is 24. Below a finger the knob is 28. So on and off can be told apart
  without colours.
- Ticks and radio buttons are 24, larger than the 20 of Google, because they are easier to see. What is chosen grows from the middle.
- A row that is chosen has the colour Chosen and corners of 16, so that the whole row says it.
- The place and the size of the knob, the mark and the corners move with the spring Press. With less motion they are there at once.

### Lines to drag on the phone

Since GM-468, as [Google's sliders](https://m3.material.io/components/sliders/specs). The parts are in `mobile/src/ui/slider.tsx`.

- An end of a part is a bar of 4 by 44 on a line of 16, with 6 free on both sides. It gets half as wide while it is held.
- The value stands above what is held, because the finger covers it, and it stays between the ends of the line.
- The place in a video or a sound has a line of 4 and a knob of 16. While it is held, they are 8 and 24.
- Everything that is dragged has a target of 48. When both ends are close together, each keeps its own half between them.
- The hand feels once where it goes no further: where the ends meet, and at the beginning and the end.
- The fields for the times and a screen reader do the same.

### The player for sound on the phone

Since GM-471. Play and pause differ in their shape, as in the media player of Android itself
([source](https://9to5google.com/2025/09/03/android-16-qpr1-pixel/)).

- The button to play is 72 and round. While it plays, the same button is for pause and has corners of 20. So its shape says which one it
  is, and it changes with the spring Press.
- 15 seconds back and on are second buttons beside it, 56 high. With large text or on a narrow phone they stand below.
- The speed is a row of buttons that touch each other. Order and Stop playing are rows of a group with what is chosen below the name.
- The small line above the bar has corners of 16. At its lower edge, a line of 3 shows the place in the sound.
- The picture in the large view takes no more than 30% of the height, so that the buttons are in view on a phone on its side.

### Watching on the phone

- After 3 seconds of playing, the title, the line and the buttons fade away, and the video is seen whole (GM-472). They come back with a
  pause, with a touch where they were, with another video and with an arrow key. A touch anywhere else pauses as before.
- They stay for as long as the video is paused, a panel is open, a finger or a keyboard is on them, or a screen reader is on.
  Whoever has asked Android for more time to act gets that time.
- Words above a video stand on a dark ground of 60% (`SHADE`), so that white words can be read on a white picture.
- The sign in the middle is round for play. When the video goes on, it gets the corners of the one for pause and leaves.
- With less motion, all of it is there or gone at once.
- `mobile/src/features/watch/leaving.tsx` does this.

### Panels, questions and notices on the phone

- A panel and a question stand on the toned ground, with corners of 28, and the page behind them is 40% darker
  ([source](https://m3.material.io/components/bottom-sheets/specs)). So nobody takes them for a page.
- A panel leaves at least 56 of the page free above it, and at both sides where the screen is wider than 640. A press there closes it.
- The line for pulling is 32 by 4, with 16 above it. On a picture it is white with a dark edge.
- A question has its title in 24, one or two sentences and its buttons below each other: first the yellow one that changes nothing, and
  last what deletes, with its words in the colour of a problem.
- What the user did a moment ago is said in one dark part above the bar, with corners of 16: what was removed, and what is chosen.
- The line with Undo stays until Undo or Close is pressed, or until the user opens something else or begins to choose. People read at
  different speeds, and a screen reader takes longer. On Windows it is the same.
- A message without a button goes by itself.
- A notice inside a page is a toned block with corners of 16 and no line around it. Its buttons stand below its words.

### The panel of a video on the phone

- The qualities are one group. The chosen one has the colour Chosen on its whole row, and its size stands at the right.
- Options is a row of the same kind. What else can be done with the video, like reading its text, comes below it.
- While a link is read, quiet shapes stand where the picture, the qualities and Options will be. They do not move, and a screen reader does
  not hear them. What happens stands where the title will be.
- The answer takes the same places. The panel stays exactly as high, so Close, the large button and the folder are where they were. This
  holds for a playlist and for a problem too.
- With large text, the size of a file goes below its name.
- `mobile/src/pages/reading-panel.tsx` and `mobile/src/features/lists/reading-list.tsx` draw the quiet shapes.

### The panel on Windows

Since GM-489. `desktop/src/renderer/src/ui/panel.tsx` draws every panel at the right edge: a video, a list, several links, search results
and its options.

- It begins below the title bar, on the toned ground, with corners of 28 at its open side. What is chosen in it stands in light blocks.
- The picture and the title, and at the bottom the folder and the large button, stay in view. The strip for scrolling begins below the picture.
- The qualities are one group with 48 for each. At first use, four of them are in view in a window of 1280 by 800. In a window
  that is lower than 720, a small picture stands beside the title.
- While a link is read, quiet shapes stand where the choices will be. They do not move, and a screen reader does not hear them. The title,
  the first quality, Close, the large button and the folder keep their places when the answer comes. Only the answer says how
  many qualities there are, so what lies below them can move. The shapes are for six, as most videos have.
- A press beside the panel closes it, but not after something was typed in it, and not when the press began inside.
- The sentence about permission stands in the panel or on the page, never in both.
- A page keeps the room for its scroll strip free, so that nothing moves sideways when it gets long.
- `desktop/src/renderer/src/pages/reading-panel.tsx`, `desktop/src/renderer/src/features/video/quiet-choices.tsx` and
  `desktop/src/renderer/src/features/lists/reading-list.tsx` draw the quiet shapes.

### Questions on Windows

Since GM-490. `desktop/src/renderer/src/ui/dialog.tsx` draws all of them.

- A question stands in the middle on the toned ground, with corners of 28, a title of 20 and text of 15. The page behind it is about a
  third darker, as behind a panel, so everybody still sees what the question is about.
- The title and the answers stay in view, and only what stands between them scrolls. Below a height of 400 all of it scrolls.
- The yellow answer comes first. Before something is deleted, removed or stopped it is the one that changes nothing. Below a
  width of 600 the answers stand below each other.
- An answer that deletes or removes is in the colour Destructive. The file of a sign-in is the one exception: deleting it is the
  safe answer there, so it is yellow.
- The field has the focus where something is typed, and the first answer everywhere else. Enter in a field gives the first answer.
- Escape closes only the question, and never the panel below it. The keyboard then goes on at what opened it.

### Messages on Windows

Since GM-492. `desktop/src/renderer/src/ui/notice.tsx` draws the notices and the red sentences, and
`desktop/src/renderer/src/features/app/bottom-line.tsx` the line at the bottom.

- A notice inside a page is a toned block with corners of 16 and no line around it, as on the phone. Its buttons are 36 high.
- What went wrong has a small round sign with an exclamation mark, because not everybody sees that something is red.
- What has just happened, like "Added to the queue", stands in one line at the bottom, in the opposite colours of the page. It lies
  over the page and never moves it, 16 above the end of the page. The line for listening and the one while choosing stand below it.
- News go after 8 seconds, but not while the mouse is on them. The line with Undo stays until it is used, closed or left behind,
  or until there is newer news.
- A problem has one heading. In a panel that is the title of the panel. Below the message are one yellow step, the other steps as
  grey buttons, and "What this means" and "Log and report" as plain words.
- A screen reader says each message once.

### Downloading on Windows

Since GM-494. The words are the same as on the phone, see below.

- The yellow line that goes through the picture has a dark line of 2 on both sides, so it is seen on every picture. Cancel
  is a grey button, and Details a plain word.
- The facts of each video begin with a bold word, like Paused or Next. The picture of a paused video is half as strong.
- Single videos that failed stand under "Not saved", above "Next".
- Six small points show that a row can be dragged, while the mouse or the keyboard is on it. A held row has the colour
  Chosen, corners of 16 and a soft shadow. Its menu moves it too.
- The last download offers Watch, Play or Open file, and Show in folder as grey buttons. Close is a plain word.
- A page with nothing on it has one sentence in the middle, and the button that helps.
- Nothing stands in for what is still being read, so nothing blinks at the start.

### Choosing several on Windows

Since GM-495. `desktop/src/renderer/src/features/saved/choosing.tsx` draws it.

- The bar is always one line, in the opposite colours of the page. It begins with the button that ends the choosing, then the
  number and the size, then All.
- What is used most stands on the right. Remove and Delete stand apart at the end, and Delete has the colour Destructive.
- Below a width of 940, Collections and Remove are only in the menu behind three dots, and below 740 everything is.
- A chosen picture has a frame of two lines, one dark and one bright, so it is seen on every picture. Its tick is yellow.
- "Watch" on the newest video has a small triangle and the same look as the length.

### Watching on Windows

Since GM-496.

- While a video or photo is open, the title bar and Windows' own three buttons are dark in both themes, so nothing bright stands
  beside the picture. The page says it with its `theme-color`, and `desktop/src/main/window/open-window.ts` colours the buttons.
- Buttons on the picture are 40 or 48 large on a solid dark ground. What cannot be pressed has a pale sign and keeps its ground.
- The button for the whole screen is at the right end of the line, beside the time.
- Play is round, and pause has corners of 16. So the form says it too, as on the phone.
- Title and buttons leave after 3 seconds without the mouse while a video plays. They are back at once with the mouse, a key or a
  pause. They stay while a menu is open, while the keyboard is on one of them, and always for a screen reader.

### The place in a video or sound on Windows

Since GM-497, as [Google's sliders](https://m3.material.io/components/sliders/specs). `desktop/src/renderer/src/ui/position.tsx`
is the same part for watching and for listening.

- The line is 6 high, with a handle of 4 by 24 and a gap of 4 on both sides. 40 of its height can be pressed.
- The time below the mouse stands above the line. It never goes past the ends of the line.
- The two ends of Only a part are larger, because each has to be found on its own.

### The taskbar, the size and more contrast on Windows

Since GM-498.

- The line in the taskbar is red after a failure until Grabmux is in front, and yellow while a queue that ran is paused. Videos that
  were only put aside for later are no pause.
- Ctrl with +, − and 0 change the size of everything. It is a setting, so it is the
  same at the next start.
- Who asks for more contrast without a contrast theme gets grey words with at least 7 to 1 and lines with at least 3 to 1. It was
  tried with Chromium's imitation only: no setting of Windows was found that asks for it without a contrast theme.

### Downloading on the phone

Since GM-466. The words come from `shared/src/ui/queue/queue-view.ts`.

- The facts of each video begin with a bold word: Next, Waiting, Paused, Planned, Waits for Wi-Fi, Waits for a connection,
  Being saved, Failed or Saved. So a state is read and said, and is never told by a colour alone. There are no badges.
- The picture of a paused video or list is half as strong, because somebody has to start it.
- What needs the user comes first: single videos that failed stand under "Not saved", above "Next", with "Try again" where
  that can help. A failed video of a list stays with its list. Only what waits can be moved.
- A list from a channel or playlist is one card with its name, its counts, its buttons and its videos.
- The last download offers Watch, Play or Open, and Share as grey buttons. Hide is a plain word, because nobody has to press
  it. Cancel and Details below the running download are grey too.

### Notifications of downloads on the phone

Since GM-476. Android draws them, and Grabmux gives the words, the picture and the colour.

- While a video is saved: its small picture, its title, the percentage with the time that is left, and one line. Android 16 has a
  style of its own for this ([source](https://developer.android.com/develop/ui/views/notifications/progress-centric)).
- The yellow of a notification is `#b07f00`. The brighter one of the app could not be seen on white, and this one has a contrast
  of 3 to 1 on the grounds of Android in both themes.
- Pause is there only for the queue, because it can go on later. A single download has Cancel, and a recording Stop and save.
- What was saved has Watch, Play or Open photo, and Share. What failed says why, and has Try again where that can help. More than
  two buttons would be cut on a small phone.
- Each video has one notification, and a newer one takes its place. Android folds several of them into one group. A queue has one
  for all its videos.
- The picture is the one that Grabmux has already. None is loaded for a notification.
- The lock screen shows no more than the user allows there.
- On Android 16, a download that the user has just started has its percentage in the status bar, and a recording its length
  ([source](https://developer.android.com/develop/ui/views/notifications/live-update)). A queue never has it.
- The category decides the sound, see [Sound](#sound). The group itself is silent.

### Contrast themes of Windows

People with weak sight choose a contrast theme in Windows. All colours are theirs then, and every ground looks like the page
([source](https://learn.microsoft.com/windows/apps/design/accessibility/high-contrast-themes)).

- What is chosen has the colour that Windows has for it, with its own colour for words. A chosen video has a wide edge in it.
- What only a ground sets apart elsewhere has an edge: buttons, fields, panels, switches and the line of a download. Links stay
  underlined, and pictures stay as they are.
- Under the mouse the edge is thicker. What cannot be pressed has the colour of Windows for that.
- A switch that is off is empty, and one that is on is filled.
- All of it stands in `desktop/src/renderer/src/contrast.css`. Each colour of the design needs one of Windows there, and a test
  compares them. The three buttons of the window take theirs in `desktop/src/main/window/window-colours.ts`.

### The menu of a saved video

Since GM-581, in both apps. Each new function wants a line here, and nobody finds Delete in a menu of twenty.

- **Giving away belongs in Send.** Everything that gives the file or its link to somebody is one level deeper, behind the line Send:
  the apps of the phone first, then the other device, and Copy link last.
- **Making a new file belongs in Edit.** What makes another file out of this one, like a shorter or a smaller one, goes behind a line Edit,
  below Send. No such tool exists yet, so there is no line. It comes with the first one.
- **Everything else needs a reason** to be here. The menu has at most 14 lines, whatever the file is. It has 13 now, so Edit still fits.
  `shared/tests/saved/menu-lines.test.ts` counts them in both apps and fails when somebody adds one too many.
- Send stands second, below Select, where Share was. Only what works with this file is behind it.
- With a single way, that way stands in the menu in place of Send: Copy link for a missing file, or "Send to phone" for a status on
  Windows, which has no address. Nobody opens a page with one line, and its name says more than Send does.
- It is one level deep and never more. The sign that lines of Settings have too says that something is behind it. On the phone a screen
  reader says "Shows more choices", and on Windows that the line has a menu. The step takes the place of the menu, as in a panel, and comes from the side.
- Back, the back button of the phone and Escape lead to the menu, and a second time closes it. On Windows the arrows to the right and to the
  left do the same as in other menus. The keyboard and the screen reader go to the first line, and back to the line Send. Closed and
  opened again, it begins with the menu.
- The four buttons on an open video stay as they are, and Share there opens the Share menu at once. Its Options have nothing that gives the
  video away, so there is no Send. Edit will be there too.
- For several chosen videos, Send is a button in the dark line of the phone, in place of Share and Google Drive. On Windows only "Send to
  phone" works for several, so it stands there by its own name.

### Menus on Windows

- A menu has the same groups as on the phone, in the same order: open and share, change, remove, and last delete, which is in the
  colour Destructive. The names stand in `shared/src/ui/common/menu-groups.ts`, and a screen reader says them.
- The title and the facts stand above the groups. The box has corners of 16 and the toned ground, the groups have corners of 12 and a
  gap of 4, and their lines have corners of 4. A line is 36 high, and 48 with a touch screen.
- The button stays grey as long as its menu is open. A menu at the mouse marks no button.
- The options while watching have the same parts: the choices, what can be done, the keys, and deleting.
- A menu is never taller than the window. Where it has too little room below its button and above it, it lies over the button. The rest
  is reached by scrolling, and its scroll bar is always in view.
- Opened with the keyboard, its first line has the focus. The arrows up and down, Home, End and the first letter of a line go through
  it, Enter chooses, and Escape closes it and goes back to its button
  ([source](https://www.w3.org/WAI/ARIA/apg/patterns/menu-button/)). Tab closes it and goes on. The list below the field for links does
  the same, and from there Escape goes back into the field.
- A right click on a video opens the menu of its three dots at the mouse. On one of several chosen videos it has the lines of the dark
  bar, and on another one it chooses that one instead, as in the folders of Windows
  ([source](https://learn.microsoft.com/windows/apps/design/controls/menus-and-context-menus)). A result of a search has no menu.
- A step behind a line is shorter than its menu, so it looks for its place again and lies right at the button.
- A screen reader hears a menu, its groups and its lines. The facts about a file are read with the name of the menu.
- The name of a button without words appears after half a second, 4 below it and with corners of 4. It stays as long as the mouse or the
  keyboard rests on the button.
- `desktop/src/renderer/src/ui/menus/menu-box.tsx` is the box of every menu, `menu-keys.ts` beside it has the keys, and
  `desktop/tests/window/menus.spec.ts` tries both in the smallest window.

### Menus on the phone

- The three dots open a menu with groups and a gap of 8 between them, always in this order: open and share, change, remove, and last
  delete. A screen reader says these names. What deletes a file is alone in the last group, in the colour of a problem.
- The title and the facts stand above the groups. An entry is 48 high, and the menu closes when it is pressed. Moving up and down
  keeps it open, because it often takes several steps.
- Below a width of 600 the menu is a panel. From there on it opens at its button, 112 to 280 wide, with corners of 16 and 4 of its
  ground around them ([source](https://m3.material.io/components/menus/specs)). The page around it stays as light as it is, and a touch
  beside it or Back closes it. A step behind a line is in the same box, which then is as high as the step.
- A field with up to seven values opens them as such a menu on every phone, as wide as the field, with a tick at the chosen one. More
  values are a panel.
- A time of the day is chosen with Android's own clock, with 12 or 24 hours as the phone is set. Its colour is that of the words, because
  Android writes white on it, and white on the yellow cannot be read.
- `mobile/src/ui/above/more-menu.tsx` draws the menus and `mobile/src/ui/select.tsx` the values, and tests read their order.

### Fields on the phone

- The field for links and words is 56 high, fully round and toned, without a line. It gets a little wider while somebody writes, and the
  button that empties it is inside ([source](https://m3.material.io/components/search/guidelines)).
- Every other field, also one that opens a list, is 56 high with corners of 28 and a line of 1 in the colour Input. The toned ground alone
  has only 1.14 to 1 against white. While somebody writes, the line is 2 thick in the colour Ring.
- Its name stands above it and stays there. An example is in the field only while it is empty.
- What is wrong stands directly below in the colour of a problem and says how to repair it. The line gets that colour too.
- With large text, the button beside a field goes below it.
- `mobile/src/ui/text-field.tsx` draws them.

### First start, empty pages and problems on the phone

- There is one yellow button at a time. Until the user has read what they agree to, that is "I understand", in the whole
  width and near the thumb, and Paste is grey. On a low phone the lines of the logo get shorter, so that this button is seen.
- An empty page has one group at its top: a sentence that says what will be here, and grey buttons that lead on. The first of
  them is always "Paste a link". There is no drawing, no made-up example and no tour.
- A problem has its message in a group. Below it are one yellow step, the other steps as grey buttons, and "What this means"
  and "Log and report" as rows of one group. What the second row opens are the next rows.
- The pages that stand in for the whole app, after a crash, with a damaged file or when it could not start, have one column of
  at most 640 in the middle (`AlonePage` in `mobile/src/ui/layout.tsx`).
- A log or a licence is a page like all others, with the arrow at the left and "Copy all" at the right.

### Hints

A hint names one function at the moment when it would have helped (GM-338). Most people never ask for one, so it stays quiet:

- One sentence or two with at most 15 words, one button that does it or leads there, and Close. There is no picture, no
  yellow button, no sound and no motion.
- It is a line above the saved videos, in the place of a notice. It is there when the page opens and never comes while the
  user looks at it, so it moves nothing that somebody is about to press. It covers nothing.
- One hint a day at most. None comes at the start of Grabmux, before the first saved video, or beside a message, a question
  or a notice.
- Whoever has used the function never sees its hint. Closing it, pressing its button and three days without an answer end it
  for good.
- At most six hints on the phone and five on Windows. A new one takes the place of an old one, and a test counts them.
- What it says is also on the page "What Grabmux can do", so nothing is lost by closing it.
- After an update that brings something, one line says so in the same place, with at most two names. It is shown once.
