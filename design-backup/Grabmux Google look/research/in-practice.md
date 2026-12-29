# Material 3 Expressive in practice (May 2025 to December 2026)

Written 2026-12-28. Practice only: what shipped in real apps. Rules, token numbers, web and studies are covered elsewhere.

How to read the marks:

- **[read]** I read the article, release note, issue or pull request.
- **[seen]** I looked at the screenshot in that article or repository.
- **[code]** I read the app's current source on GitHub. It proves what is built, not how it feels.
- **[snippet]** Only a search result's summary. Android Authority, Android Headlines and Neowin blocked automatic reading, so treat these as weaker.
- **[conclude]** My own judgement.

Dates are of the article. Nearly every Google change is a slow server-side rollout, so a date is "widely seen from about then". Pixel sizes are not given: no article states them.

Short links: `9to5:` stands for `https://9to5google.com/`.

## The big picture

- The editor-in-chief of 9to5Google calls the result "Material 3.5": mostly swapped components, not rethought pages. He praises the motion (pull to refresh in Photos, loading shapes) and complains about pages that are "too cluttered or dense" and "over-containerized, especially interfaces that are primarily list views". Extra large buttons "look comical" to him (Meet, Clock's stopwatch). [read] 9to5:2025/12/27/recap-material-3-expressive/
- By 2025-11-17 "most Google apps" had it. [read] 9to5:2025/11/17/google-material-3-expressive-redesign/
- In 2026 the news changed from "first redesign" to corrections: Drive's container came back, Fitbit removed its floating toolbar, Chrome got grouped settings, Photos and Translate got a floating bottom bar. Sources below.
- YouTube and YouTube Music do not follow it. 9to5Google: they "have their own design language that's distinct from Google services". [read] 9to5:2025/10/14/youtube-video-player-redesign/

## Google's apps, one by one

### Google Photos (the closest relative of a "Saved" page)

- **Albums, 2025-06-02.** The buttons under the cover were replaced by one floating toolbar with Share, Add photos, Edit. Sort moved to the top bar. [read] 9to5:2025/06/02/google-photos-albums-redesign/
- **Backup state, 2025-08-05.** The app name at top left is gone. The logo shows for a few seconds, then turns into a pill: "Preparing backup", "Backing up photos" with a small wavy circle, then "Backup complete" with a cloud icon. Tap or pull down for details, such as how many items are safe. [read, seen] 9to5:2025/08/05/google-photos-backup-redesign/
- **Pull to refresh.** The grid slides down as a sheet with large rounded top corners, and one shape morphs in the coloured layer behind it. [seen, same article] Called "the highlight" of the motion in the December recap.
- **Viewer, 2025-08-25.** Date, time and place on top of every picture. Only star and overflow in the corner. Bottom row: Share, Edit, Add to, Trash, as labelled icons. All else is in the overflow. A reader complained that options that used to be easy to reach are now hidden behind three dots. [read, seen] 9to5:2025/08/25/google-photos-viewer-redesign-android/
- **Video editor, 2025-12-09.** Tools in a carousel, compact "if not overly so", so that the preview stays large. [read] 9to5:2025/12/09/google-photos-video-editor-redesign-25/
- **Floating bottom bar, iOS 2026-02-12, Android 2026-07-08, wide 2026-07-17.** A solid pill with Photos, Collections, Create as text. Only the current tab also gets an icon and a filled pill. A separate circle on the right is search. It does not hide on scroll. The date became a second small pill that appears while scrolling and then leaves. "Show dates in grid" in Photos view settings brings the old dates back. [read, seen] 9to5:2026/07/17/google-photos-floating-bottom-bar-android/ and 9to5:2026/02/12/google-photos-floating-toolbar/
- **Layout choice.** "Photos view" has a picker with three drawn layouts: Comfortable, Day, Month. [seen, same July article]
- **Collections, 2026-10-26.** Sections became carousels with "View all", which can be hidden, reordered and pinned. A reader calls it "surprisingly deep customisation". [read] 9to5:2026/10/26/google-photos-collections-redesign/

### Files by Google

- **2025-08-18.** Layout "mostly unchanged". Recents is a carousel with sizes large, medium, sliver, each with name, folder and an overflow button on the picture. Below: a two-column set of rounded cards (Downloads 23 MB, Videos 3.0 GB) with icon, name and size. Two FABs merged into one centred pill for Quick Share and scan. List rows got larger square previews at the left. Grids use rounded squares. Phones got a narrower navigation rail. [read, seen] 9to5:2025/08/18/files-m3-expressive-redesign/
- **[seen]** The centred pill lies on top of the "All storage" cards and hides part of a label. The text on the carousel pictures is hard to read when the picture itself contains text.
- **Wavy progress** was found in a test build: in the middle of the screen while installing an APK or making a ZIP. [read, about a teardown] tech.yahoo.com/apps/articles/files-google-could-drop-old-131057250.html. I found no proof that it shipped.

### Google Drive

- **2025-08-27.** Search app bar (menu and account outside a taller field), short bottom bar, FAB menu instead of a bottom sheet, connected button group for list or grid. The FAB menu has six items plus a second camera button. The writer: "a really tall interface", "not ideal for one-handed usage", and separate containers for each file "look a bit busy". [read] 9to5:2025/08/27/google-drive-material-3-expressive-redesign/
- **2025-09-24.** The container around the list disappeared again. [read] 9to5:2025/09/24/google-drive-m3-expressive-list-view/
- **2026-01-06.** It came back: rounded at the top, squared at the bottom, small side margins. Search bar and bottom bar lie on the same background layer. [read, seen] 9to5:2026/01/06/google-drive-m3-expressive-redesign-complete/
- **[seen]** The row "Name, arrow" and the list or grid switch sit inside the container as its first row. Rows are divided by a hairline of background, with no lines drawn.

### Gmail

- **2025-08-26** one container around the list, then **2025-09-02** one container per mail: a small gap between them, the first and last with rounder outer corners. Swipe actions grow as a "gooey" pill. Reply and Forward are filled. [read, seen] 9to5:2025/08/26/gmail-material-3-expressive-redesign/ and 9to5:2025/09/02/gmail-material-3-expressive-containers/

### Google Messages

- **2025-08-19 to 08-26.** Released screen by screen. The home list stays in ONE container, not one per line. Settings lines each have one. The attachment menu lost its colourful circles for pills in a wider grid. In "New chat", a selected person changes from rounded rectangle to pill. The media picker has a button group that morphs. [read] 9to5:2025/08/20/google-messages-homepage-redesign/, 9to5:2025/08/19/google-messages-material-3-expressive-redesign/, 9to5:2025/08/26/google-messages-chat-redesign/

### Phone by Google

- **2025-08-21.** Four tabs became three (Home, Keypad, Voicemail). Favorites became a row of faces above the calls. Contacts moved to a drawer. Every call has a container. In-call pills morph to rounded rectangles when on, and "end call" is larger. [read] 9to5:2025/08/21/google-phone-material-3-expressive-redesign/
- **2026-01-19.** Short bottom bar. "Actual space savings are quite minimal. It's more of a consistency change." [read] 9to5:2026/01/19/google-phone-m3-expressive-bottom-bar/

### Clock and Recorder

- **Clock 8.1, 2025-08-27.** Short bottom bar, outline icons that fill when selected. Active alarms have a bright background. Alarm editing moved from inline controls to a sheet. Stopwatch has giant Stop, Reset, Lap buttons, with laps as cards. [read] 9to5:2025/08/27/google-clock-material-3-expressive-redesign/
- **Recorder, 2025-08-23.** Playback: one very wide Play button between two tall pills for back and forward. Play is oblong, Pause is rectangular. Everything else went to a sheet with three groups (Delete, Share, Crop; then Search, Transcribe again, Clear voice with a switch, Playback speed with "1x"; then help). The writer finds search in an overflow menu "an oversimplification". [read, seen] 9to5:2025/08/23/pixel-recorder-material-3-expressive/

### Play Store

- **January and February 2026, v49.7 to v49.9.** The circle around an app icon while it downloads or updates became a wavy ring, and page loading got the morphing shape. [read] sammyguru.com/google-revamps-play-store-with-new-download-animations/ (2026-01-23) and jetstream.blog/en/google-play-store-deepens-material-3-expressive-integration-update/ (2026-02-03)
- The bottom bar never followed the Material 3 changes (stated 2025-12-12). [read] 9to5:2025/12/12/google-home-bottom-bar/

### Android itself: Settings, media, volume, permission prompts

- **Android 16 QPR1, 2025-09-03.** Quick Settings tiles change from pill to rounded rectangle when on. Media player: Play is a pill, Pause a rectangle. Neighbouring notifications "subtly respond to your drag". [read] 9to5:2025/09/03/android-16-qpr1-pixel/
- **Permission prompt, 2025-07-02.** Three full pill buttons. "This visual distinction might help reduce unintended taps." The privacy dashboard in containers looks "a bit more visually cluttered". [read] 9to5:2025/07/02/m3-expressive-privacy-dashboard/
- **Media carousel, Android 17 QPR1 Beta 3, 2026-05-20.** Other players shrink to slivers at the sides. The writer: it is "needlessly condensing" controls that were already tiny, and with two cards it looks "like a visual bug". [read] 9to5:2026/05/20/android-17s-media-player-carousel-gets-a-card-based-redesign-in-qpr1-beta-3/
- **Screen recorder, Android 17, 2026-03-19 and 03-26.** The dialog became a small floating pill over other apps: choose screen or app, a few switches, one red Stop. It opens again from the status bar. Afterwards a preview page offers edit, share, delete, new. A leaked drawing tool was dropped. [read] 9to5:2026/03/19/android-canary-2603-introduces-redesigned-pill-shaped-screen-recording-menu/
- **Setup wizard, Android 16 QPR2 Beta 2, September 2025.** Thicker buttons and card-like groups on some pages. [snippet] androidauthority.com/android-16-qpr2-beta-2-setup-wizard-material-3-expressive-refresh-3598892

### Quick Share, photo picker, file picker, share sheet

- **Quick Share, 2025-09-24.** The bottom sheet became a full page with two tabs, Receive and Send. Each step is a labelled container: "You'll appear as", "Select files to share", "Send to your devices". A new progress indicator, and at the end the next steps "View downloads" and Google Photos. [read, seen] 9to5:2025/09/24/quick-share-fullscreen-redesign/
- **[seen]** "Who can share with you" is a model settings page: one bright full pill with the main switch, then four radio rows, each with one sentence, as one group with thin gaps.
- **Photo picker.** A search field at the top was arriving in July 2025. [read] 9to5:2025/07/08/androids-photo-picker-getting-a-search-function/. Since January 2026 it can be built into an app's own page and expanded from a small to a full view. [snippet] Android Developers Blog, 2026-01-27
- **File picker, December 2026, Canary only.** From full screen to a rounded bottom sheet, two tabs (Suggested, Browse) instead of a drawer, dropdowns for place, type and time. [snippet] androidauthority.com/android-file-picker-material-3-express-redesign-android-canary-3747008
- **System share sheet.** I found no report of an Expressive redesign, in 2025 or 2026.

### Chrome

- **Chrome 141, 2025-10-26.** Overflow menu: forward, bookmark, download, page info and refresh as circles in one row at the top. The star becomes a rounded square once saved. Chrome did not enlarge buttons. A split progress line in the address bar was only partly rolled out. [read] 9to5:2025/10/26/chrome-141-android-m3-expressive-redesign/
- **Settings, 2026-04-02, Chrome 146.** Every line is a card, lighter than the page, with a small gap. The first and last of a group have rounder corners. The gaps between groups "improve glanceability quite a bit". [read, seen] 9to5:2026/04/02/chrome-material-3-expressive-settings/
- **Reading mode, 2026-02-28.** The controls are in a bottom sheet with containers and morphing shapes, while the page stays visible. [read] 9to5:2026/02/28/chrome-android-reading-mode-redesign/
- **Second bottom bar, 2026-08-31.** "Too much chrome": three stacked rows with tab groups. The writer left the bottom address bar because of it. In 2020 a similar design was dropped as "disorienting" to mainstream users. [read] 9to5:2026/08/31/chrome-redesign-too-much-ui/
- **Download page.** I found no report of a redesign.

### YouTube and YouTube Music (own style, but the reader's subject)

- **Player, announced 2025-10-14, wide 2025-10-23.** Goal: "obscuring less content". Landscape actions sit in one pill at the bottom left. Controls moved in from the edge, away from round screen corners (a reader praises this). The picture no longer darkens when paused. Double-tap seek is smaller. [read] 9to5:2025/10/23/youtube-video-player-icon-redesign-rollout/
- **2026-11-30.** Subscriptions moved from the bottom bar to a strip at the top, and the current tab became a translucent "glassy pill". The writer is "not entirely convinced". [read] 9to5:2026/11/30/youtube-on-mobile-adds-glassy-pill-navigation-buttons/
- **YouTube Music, 2025-09-11 and 2026-04-23.** The seek bar has no knob and gets thicker when touched. The queue slides up halfway while cover and controls stay. **2026-12-11:** the same half view for lyrics and related. **2026-12-23:** cover to the screen edges, a tap shrinks it and the app should remember that. [read] 9to5:2026/04/23/youtube-music-split-now-playing-redesign/, 9to5:2026/12/11/youtube-music-now-playing-redesign-split/, 9to5:2026/12/23/youtube-music-fullscreen-art-library-pins/
- **Navigation.** Search moved into the bottom bar in a test on 2025-08-28; a second tap opens the keyboard. In November 2026 the Samples tab was removed, which leaves Home, Search, Library. A reader had kept tapping Samples by accident. [read] 9to5:2025/08/28/youtube-music-search-bottom-bar/, 9to5:2026/11/17/youtube-music-no-samples-tab/

## Third-party apps

| App | State on 2026-12-28 | What it does |
| --- | --- | --- |
| **YTDLnis** (11.9k stars) | Expressive since v1.9.2, 2026-12-25 [read] | "Upgraded to Material 3 Expressive, with styling fixes all over the place." Mostly swapped styles: pull request 1508, 75 files [code]. New: format sheet with separate video and audio tabs, search in the queue, recent folders on the download card, and progress is kept when you leave and return |
| **Seal** (32k stars) | No Expressive version. Last release 2.0.0-alpha.5, 2024-11-29. In the newest 20 commits only sponsor notes since April 2025 [read] | Material 3 of 2024. Its sheet and queue are still instructive, see part 4 |
| **Kite** (145 stars) | v1.0.3, 2026-04-19 | A newer downloader that advertises "Expressive UI" in its README. I did not check that. It also offers private accounts by sign-in, so it is no model for the rules of this product |
| **LibreTube** (13k) | Expressive parts merged 2025-09-12 [read] | Audio player and icon buttons. The maintainer noted that some button animations were buggy because of the alpha library, and dropped the seconds text from the seek buttons as "not that useful" (pull request 7444) |
| **Tubular** | Archived, last release 2026-03-09 [read] | Nothing on Expressive found |
| **Metrolist** (16.8k) | Migration 2025-06-25 (12.1.0), wavy line 2026-01-09 (12.9.0), full redesign 2026-11-14 (14.0.0) [read] | A mini player with a cookie-shaped cover that turns while playing. A user says the many options for it are "clutter" and good defaults should replace them (issue 5858). The old About page had a pattern of tiny rotated logos that "read as noise", replaced by two large shapes (6517) |
| **PixelPlayer OSS** (536) | On Material 1.5 since 2026-10-26 [read] | All 18 sliders on the standard one, last spinners replaced by the loading shape, connected toggle buttons, album covers that slide with masked edges. Its own 1,518-line carousel was deleted for library parts (pull request 187) |
| **Mihon** (26.6k) | Selective | Wavy ring while a chapter downloads, Material Symbols icons (changelog) [read]. A user asked for only the Expressive colours, since the shapes "might be too distracting for a reading app" (issue 2603) |
| **ReadYou** (7.8k) | 0.16.2, 2026-06-03 | Release notes list scrollbars and Google Sans Flex (0.16.0, 2026-01-25). No Expressive redesign found [read] |
| **Tomato**, **Openreads** | Named by a 9to5Google reader | Praised as better examples than Google's own: "simple, well structured" (comment under the December 2025 recap). One opinion |

[conclude] The well-kept apps that are about content (Mihon, ReadYou) took one or two parts. The player apps took everything. The two best-known downloaders are behind both groups in design.

## 1. Patterns shared by at least three Google apps

1. **Grouped rows in containers.** Gmail, Chrome settings, Phone, Contacts, Messages settings, Quick Share, Drive, Wallet, Recorder's sheet. Always the same recipe: rows of one tone, small gaps instead of lines, rounder corners only on the outside of the group, a side margin, a small label above. [read, seen]
2. **Two depths of this.** One container for a stream people scroll (Messages home, Drive's outer container). One per row for settings and short groups (Chrome, Recorder, Quick Share). Gmail and Drive do both. [read]
3. **Search app bar.** Taller pill with menu and account outside it: Drive, Docs, Gmail, Keep, Meet, Password Manager. Apps without a menu or account button cannot use it well (Contacts, Phone). [read]
4. **Short bottom bar** with three or four tabs: Clock, Drive, Contacts, Home (2025-12), Phone (2026-01). Admitted gain: consistency, hardly any space. [read]
5. **Floating pill as main navigation:** Chat, Finance, Photos (2026-07), Translate (2026-12). A growing minority. 9to5Google says that the guidelines describe that part for page actions. A reader there quotes the guidelines as allowing it between related pages. [read]
6. **Shape says state.** Selected or active changes shape: Quick Settings, in-call buttons, Messages' group picker, Chrome's star, Fitbit's button group, play and pause in Recorder and the system player. [read]
7. **A connected button group for two to five views** instead of tabs or a menu: Drive (list, grid), Fitbit (periods), Messages' media picker, Pixel Screenshots. [read]
8. **One dominant button, others tonal:** Recorder's Play, Phone's end call, Gmail's Reply, Drive's FAB. [read, seen]
9. **Two kinds of waiting.** A morphing shape for short waits (Photos refresh, Play pages). A wavy ring or line for real work (Photos backup, Play downloads). [read]
10. **Secondary actions go to a sheet with groups:** Recorder, Clock's alarm, Chrome's reading mode, Photos' viewer overflow. Search and frequent actions suffer from it. [read]
11. **Two loose buttons become one pill:** Files' home, Photos' album. [read]

## 2. Taken back, or disliked

| What | What happened | Source |
| --- | --- | --- |
| Container around Drive's list | Out 2025-09, back 2026-01, now square at the bottom | Drive section |
| Docs, Sheets, Slides home | Rolled back after about a week in November 2025, returned 2025-12-15 with "no obvious changes" | 9to5:2025/11/12/google-docs-material-3-expressive-2/ |
| Floating toolbar in Fitbit | Removed 2026-03-12 for a button group on top. "Less dense and cleaner", and the bottom of the page is no longer covered. Cost: worse for one hand | 9to5:2026/03/12/fitbit-material-3-expressive-toolbar/ |
| Search bar on the Pixel home screen | Separated containers removed 2026-03-06. The writer regrets it: separation was "one of the best aspects". Three icons side by side look cluttered | 9to5:2026/03/06/android-16-qpr3-pixel-launcher-search/ |
| Gboard shortcuts as large pills | January 2026, withdrawn in May, back in June in the beta. Six per page instead of all at once, labels that must scroll. A user: "a terrible problem" for a thing meant to be quick | 9to5:2026/06/04/gboard-shortcuts-redesign-beta-wide/ |
| Phone's Favorites and Contacts moved | "Clunky and less intuitive"; guides on going back appeared within days (2025-08-25). A reader poll was mostly positive all the same [snippet] | techissuestoday.com/google-phone-new-ui-revert, androidauthority.com/i-love-new-google-phone-app-redesign-survey-results-3592446 |
| Drive's FAB menu with six items | Too tall, out of reach for the thumb | Drive section |
| Extra large buttons | "Comical", out of proportion (Meet, Clock) | December 2025 recap |
| YouTube's translucent player controls | Edges "significantly more difficult to see", buttons take more room. Worse on desktop than on phones | 9to5:2025/10/15/what-do-you-think-of-youtubes-new-video-player-redesign-poll/ |
| YouTube again, December 2026 | New wave of complaints: changed playback indicators, moved menus, larger Shorts pictures [snippet] | androidauthority.com/youtube-desktop-mobile-ui-changes-backlash-3749512 |
| YouTube Music's half view | A reader: no quick way to the full queue any more, Save pushed off the screen | 9to5:2026/04/23/youtube-music-split-now-playing-redesign/ |
| Wavy line | A reader: like "a parenting app", a thin line "between cool and childish" | 9to5:2025/05/16/material-3-expressive-loading-indicator/ |

For balance: in two Android Authority reader polls about two thirds liked the look (63% of over 3,000 votes; two thirds of 2,209). [snippet] androidauthority.com/android-material-3-expressive-design-poll-results-3554752/ and .../liquid-glass-material-3-expressive-poll-results-3616694. Such readers are not typical users.

[conclude] People rarely object to colour, corners or motion. They object to four things: **something moved, something is hidden one level deeper, fewer things fit on the page, something floats over the content.**

## 3. The best real example for each page

Facts are marked above. "Take" and "Leave" are my conclusions.

**Saved (grid of thumbnails): Google Photos, July and October 2026.**
Does well: the grid runs edge to edge under the bar, dates appear only while scrolling but can be fixed in place, density is a visible choice of three drawings, backup state is one small pill at the top.
Take: density choice, the date that helps while scrolling, state in one pill. From Files: list rows with a large preview, name, size and age.
Leave: text drawn on the thumbnail (Files' carousel and YTDLnis show how badly it reads). Photos can do without titles, saved videos cannot, so put title and length under or beside the picture.

**Downloading (progress and queue): Play Store for the row, Photos for the summary, Quick Share for the end.**
Play Store: progress is drawn around the picture of the thing itself, so picture, name and progress are one object. Photos: one sentence in a pill says the state from any page and opens the details. Quick Share: finishing offers the two sensible next steps.
Take: wavy only for the item that is truly moving. Waiting, paused and failed should stay flat, so that motion means work. That last part is my conclusion, and I saw no app that does it consistently.

**Search (one field for links and words): Drive or Gmail for the field, YouTube Music for its place.**
Does well: a tall centred field that is clearly the main thing, nothing else inside it. In YouTube Music, search is a tab under the thumb, and a second tap opens the keyboard.
Take: field first, filters under it. YTDLnis offers "link you copied" as a button on this page [code], which is the best idea of any downloader here.
Leave: three icons inside the field (Pixel's bar).

**Bottom sheet for quality: Recorder's sheet, with Quick Share's choice rows.**
Does well: title and facts on top, rows in groups by meaning, the current value shown at the right of its row ("1x"). Quick Share: radio rows with one plain sentence each, thin gaps, one group.
Take: at most two groups, for example picture and sound, then "Download" as the one large filled button.
Leave: chips that scroll sideways out of view (Seal).

**Small panel over other apps: Android 17's screen recorder.**
Does well: takes little room, has the few switches needed at that moment, one obvious main action, can be opened again from the status bar, and ends in a preview with clear next steps.
Take: the same life cycle: choose, go, small sign of progress, result. No tabs and no form.
Weak evidence: it is known from articles about beta versions. The system share sheet itself offers no new model.

**Video player: YouTube for landscape, Recorder for the buttons.**
Does well: YouTube keeps the picture undimmed on pause, pulls controls in from round corners and shrinks the seek animation. Recorder gives Play about half of the width, with back and forward as tall pills beside it, and Play and Pause differ in shape. YouTube Music's bar without a knob gets thicker when touched.
Leave: translucent buttons on moving video, and frequent actions behind three dots.

**Settings: Chrome, April 2026, and Quick Share's page "Who can share with you".**
Does well: groups with a plain label, current value as the second line ("Google", "Bottom"), rounder outer corners, clear space between groups. Quick Share puts the one switch that rules the page in a bright pill on top.
It is also the safest page to start with: the only complaints I read were small ones about Chrome's old switches and the edge of the screen.

**First start: no good public example found.**
Only the setup wizard's thicker buttons and card-like groups are reported [snippet]. The permission prompt with three equal full-width buttons is the best related piece. YTDLnis has a welcome page with language, permissions and update checks [read, code]. [conclude] For a downloader, the permission question matters most: ask when it is needed, one at a time.

## 4. What download apps do, and where they are weak

### Seal

Sheet, in the released pictures of 2022 to 2023 [seen] and in today's code [code]:

- Title "Configure before downloading", then type (Audio, Video, Playlist, Commands) as a segmented row, then two choices: **Preset** with one line that describes it and a pencil, or **Custom**, which opens the format page. Extra settings are folded. Cancel and Download at the bottom.
- The format page puts one **Suggested** card first and then all others as cards in two columns.
- Good: the normal case is one tap, because the preset is already chosen. The suggestion comes first. Download is at the thumb.
- Weak: codes such as "399 - 1920x1080 (1080p)+251 - audio only (medium)" and "WEBM (AV01 OPUS)" are the headline. Rows of chips are cut off at the edge. Cancel is as large as Download.

Queue [code]: filters All, Downloading, Canceled, Finished. A grid or list. Each state has its own icon, a number with one decimal, and a small ring of 14 dp. Every action, also cancel and resume, is in a sheet behind three dots. A "video count, audio count" line on top.

- Good: one place for all states, with clear names. Copy the error report is one of the actions.
- Weak: progress is a tiny ring. Failed downloads are filed under "Canceled", so an error looks like the user's own choice. No remaining time in that status row.

### YTDLnis

Sheet: released pictures of April 2023 [seen], today's layout [code].

- Preview on top, title "Download" with a clock (schedule) and the Download button **at the top right**. Tabs Audio, Video, Command. Then fields for title, author, container, format with codec and size, folder with free space, and chips for subtitles, chapters, cut.
- Good: free space beside the folder and the size on the format. Scheduling is one button. Loading placeholders keep the sheet from jumping. Version 1.9.2 keeps Download disabled until the data is there.
- Weak: it is a form. The main button is far from the thumb. "id: 247", VP9 and AVC1 have the same weight as 1080P. The same quality appears twice or more (1080P WEBM, 1080P MP4), and the user must know the difference.

Queue: tabs such as Running, In queue, Cancelled, Errored. The card is filled by the thumbnail, and the progress is a 30% transparent layer that grows over it. Title and author are white with a shadow on the picture. Below them two lines in a fixed-width font. In the 2023 picture these are the raw output of yt-dlp: "[download] 14.4% of 13.93MiB at 800.70KiB/s ETA 00:15". Today's code still puts the worker's output text into the same fixed-width field of 11 sp, and a tap on it opens more.

- Good: the whole card is the progress, readable from a distance. Pause, resume and remove are on the card, "Pause all" is a floating button. The queue can be reordered, and searched since 1.9.2.
- Weak: text on pictures, technical output as status, a new look around an unchanged structure. Until 1.9.2 a card forgot its progress when you left the page. Issues 1442 (paused downloads start again from zero) and 1424 (paused ones start by themselves), closed in November and October 2026, show that Pause is a promise users check. [read: titles]

### What both share

[conclude]

1. They speak yt-dlp's language. Nobody turns "AV01, 399, WEBM" into "Best, 1080p, 19 MB, plays on all newer phones".
2. They put too much on the sheet: file name, folder, codec, subtitles, commands in front of the one question, which is "how good, and sound or video".
3. Neither shows the stages (reading the link, picture, sound, joining) as a calm sentence. YTDLnis now remembers a stage such as "[BurnSubs]", but prints it as a code.
4. Neither found an end. Nothing like Quick Share's "View downloads".
5. Expressive reached them as styles for buttons. The room for a better page is in words, order and reach.

## Conclusions for the reader

All [conclude].

1. Start with grouped rows on Settings and on the quality sheet. It is the most shared and least criticised pattern.
2. For Saved, use one background layer and let the pictures be the containers. Do not put cards around cards.
3. Keep the bottom bar docked and short unless the grid really gains from a floating one. Fitbit's step back is about covered content. Photos works because its content is pictures.
4. If a floating bar or button is used, give the page enough space at its end so that nothing stays covered.
5. Never move or hide what people use daily just because a new part exists.
6. One very large button per page at most. Three giant ones are the stopwatch problem.
7. Change shape for state (chosen quality, play or pause). Use it as a second sign beside colour or an icon, not as the only one.
8. Morphing shape for reading a link (seconds), wavy line for downloading (minutes), flat for everything that stands still.
9. A bottom button group for two or three views is fine. A FAB menu with six entries is not.
10. Solid surfaces over video and pictures. See-through controls are the one look that draws steady complaints.

## What I could not find

- System share sheet: no Expressive redesign reported. Chrome's download page: nothing. YouTube's own Downloads page and quality sheet: nothing.
- Files by Google: whether the wavy progress ever shipped.
- First start in Google's apps: no article with details.
- Exact sizes, gaps and durations in any Google app.
- Current pictures of Seal 2.0 and of YTDLnis after its December 2026 upgrade. Their repositories still show 2022 to 2023, so today's look is known only from code.
- What Android Authority wrote in full, since it blocks automatic reading. It is the main source for teardowns and polls.
- Tests with ordinary users. Almost all dislikes here come from writers and commenters on fan sites.
- Tomato, Openreads and Kite: named, not examined.
