# Android app against Material 3 Expressive: gaps

State: 2026-12-28. Judged at commit `3c72abaa`, before the trial. The trial in `mobile/src/ui` was not judged.

## 1. How to read this

- **Now** names a picture in `D:/code/_tmp/m3/phone` or a file with its line. Paths start at `mobile/src/` unless they say otherwise.
- **Google** names a source. `C 13` is section 13 of `components.md` (Google's code), `P` is `in-practice.md` (what Google's apps do), `E` is `evidence.md` (studies and accessibility).
- **Verdict:** DO = clearly do. ADAPT = take the part that helps and leave the rest. LEAVE = as is, with the reason.
- **Size:** S = one or two files. M = one shared part and the places that use it. L = several parts, a change of layout, or native code.
- "Calculated" means that I worked it out from the colour values. Nothing was measured on a phone.
- The file `rules.md` (Google's written guidelines) was not there when I finished, so nothing here cites it.

**One finding above all others.** `evidence.md` found no proof that springs, morphing shapes, wavy lines or rows in boxes help people. It did find proof for clear containers around meaningful groups, a large main action near its content, 48 dp targets and words on actions. The app already has most of these. So the gaps that clearly help a user are few: 05, 06, 09, 12, 19, 21, 22, 25, 30, 31, 42, 46, 60 and 63. The others make the app look like a part of today's Android, which is a fair reason but a different one.

**Rules of the app that Material touches.** These are written in `docs/design/README.md`, so a ticket has to change the text there first, with the owner's yes:

| Rule today | What it stops |
|---|---|
| "nothing bounces, goes past its place or celebrates" | Springs with overshoot. Only Google's fast spatial spring bounces visibly, by 9.5%; the default one goes 1.5% too far (C 1b, calculated) |
| "Only the place and the transparency move, and colours change" | Corners that change while pressed, a knob that grows |
| Corners 6, 8, 12 and 20 | 28 for sheets, 16 for groups, full for buttons |
| "Grey boxes are for a few choices beside each other and for a second button. A button beside a video or a sentence is a plain word" | Rows on grounds, tonal buttons in rows |
| "Icons only for what everybody knows" | Icons in buttons, menus and settings rows |

**My proposal for these five:** keep the first two, except that corners may jump (not glide) when something is pressed or chosen. Change the third. Widen the fourth to "groups of rows in Settings, Options and menus". Keep the fifth.

## 2. What is already right

- Paste is the one yellow button of the bar, at the thumb, 64 high with icon and word. Google's button of this kind is 56 high (C 12).
- One yellow button in a place, all others quieter (P 1, pattern 8).
- Words on actions, 48 dp targets almost everywhere, digits of equal width for progress (E 4 and 5).
- Quality is a list with sizes in the main panel. For 4 to 8 named choices that is the safer part (E 4.2).
- Buttons on a video are solid. See-through ones draw steady complaints (P, conclusion 10).
- Sheets close by Close, Back, a press beside them and a pull. Widest 640, the same as Google (C 13).
- Undo stays 10 or 30 seconds, and longer when Android asks for it (E 4.4).
- Every touch has a second way, and a test checks it. A pulled knob works with TalkBack.
- Less motion is followed everywhere. Haptics are Android's own effects and need no permission (`Feeling.kt`).
- The permission for notifications is asked at the first download, not at the start (P 3, first start).
- Saved has no cards around its pictures: "use one background layer and let the pictures be the containers" (P, conclusion 2).
- Dates beside the handle appear only while scrolling, as in Google Photos (P 3).
- Listening uses Android's own media notification with buttons for 15 seconds (`ListenService.kt`), and holding the app icon shows three shortcuts (`Shortcuts.kt`).
- Dark theme follows the phone or the setting. Text there has 4.8:1 and more on every ground I calculated, also on the new ones proposed below.
- Search has the field first and grounds below it. The copied link is one press away on every part.

## 3. Foundations

**01. No levels of surfaces** | DO | M
- Now: page, card and sheet are all `#ffffff` in light (`ui/colours.ts:5-7`). A sheet, a dialog and a group differ from the page only by the dark behind them or a 1 dp line of 1.30:1 (calculated). `settings-light-390`, `video-light-390`.
- Google: page N98, containers N100, 96, 94, 92 and 90. In dark N6, and 4, 10, 12, 17 and 22 (C 18). Sheet is surfaceContainerLow, dialog and search field are High, bars and menus sit between (C 10, 13, 14).
- Why: the eye sees what belongs together and what lies above without lines.
- Do: name five levels and use the greys that exist. Light: page `#ffffff`, low `#f7f8f5` (new), container `#eff1ed`, high between the two, highest `#e2e5df`. Dark: page `#0e100f`, low `#181b19`, container between, high `#262a27`, highest `#343935`. Grey text keeps 5.26:1 or more on all of them (calculated). The page of Saved stays white, so that pictures stand on white.

**02. Colour for "chosen" is only black** | ADAPT | S
- Now: chosen is black with yellow (`mark`), rows have no ground when chosen (`ui/choice.tsx:97`). `video-light-390`.
- Google: chosen rows, chips and bar items use secondaryContainer, a pale tone of the brand colour (C 8, 10, 15).
- Why: a pale ground behind the whole row is found faster than a 24 dp mark at its edge.
- Do: one new role, for example `#ffefbf` with `#121512` (16:1) and `#4a3d12` with `#f4f6f2` (9.8:1), both calculated. It never stands alone: its contrast to white is only 1.14:1, so the mark, a bold word or an icon stays. The brand yellow itself does not change. The owner should see this tone first.

**03. Corners do not follow the scale** | ADAPT | S
- Now: 6, 8, 12 and 20 (`ui/colours.ts:35`), and loose values: 5, 9, 13, 24, 26, 32.
- Google: 4, 8, 12, 16, 20, 28, 32, 48 and full (C 2).
- Why: at the same size, rounder outer and tighter inner corners show which rows are one group.
- Do: 4 inside a group and for words on a picture, 8 small, 12 pictures, 16 groups and menus, 28 sheets and dialogs, full only for switches, chips, the bar's mark and buttons (see 08). One table in `colours.ts`; no other number in a screen. Windows shares the names, so its own values must be decided at the same time.

**04. No type scale** | DO | M
- Now: three sizes with names, 14/19, 16/22 and 19/25 (`ui/text.tsx:14-16`), and at least nine more in the screens: 11/17, 12/17, 13/18, 15/20, 22/28, 24/32, 32/38, 32/40, 34/40.
- Google: 15 steps, of which a small app needs seven: 32/40, 24/32, 22/28, 16/24, 14/20, 12/16, 11/16 (C 17).
- Why: 15/20 beside 16/22 and 14/19 looks like an accident. More room between lines helps long texts.
- Do: names for the seven steps, plus tabular digits as an option. Numbers of progress go to 32/40, the first page from 34/40 to 32/40, tile titles from 15/20 to 16/24 or 14/20. **Risk:** titles of two lines on Saved grow by 8 dp per row at 16/24, so choose 14/20 bold there.

**05. Pressed looks different in each part, or does not show** | DO | M
- Now: buttons and settings lines get grey, icons get a round ripple (`ui/icon.tsx:50`, the only one), buttons on dark lines fade to 0.7 (`ui/dark-line.tsx:43`). Nothing shows on ticks and radio rows (`ui/choice.tsx:97`) and switches, and word tabs only darken a word that is not chosen (`ui/word-tabs.tsx:52`). Nothing either on the name of a switch line (`ui/line.tsx:79`), tiles while choosing (`features/saved/choosing.tsx:50`), the running line above other pages (`features/app/top-bar.tsx:78`), Close on a picture (`ui/icon.tsx:75`), the folder line (`features/files/save-folder.tsx:46`) and the times in a text (`features/text/video-text.tsx:132`).
- Google: one layer of the text colour on everything that can be pressed: pressed 0.10, focus 0.10, dragged 0.16 (C 3).
- Why: people press twice when nothing answers, and here most of the choices are silent.
- Do: one part "Pressable with a state" used by all. Keep the app's soft release.

**06. No ring for keyboard focus** | DO | M
- Now: the colour `ring` is used only for the link field's line and for cursors (`features/sites/link-field.tsx:35`, `ui/text-field.tsx:10`). No button, row or tab says in the code how it looks with focus. What Android draws by itself was not seen.
- Google: outer line 2 at inset 0, inner line 3 at inset 1 (C 3). WCAG 2.4.13 describes an outline of at least 2 px with 3:1 (level AAA, E 5.1).
- Why: people with a keyboard, a switch device or a tablet cover cannot tell where they are.
- Do: together with 05, 2 dp in `ring` and a gap of 2.

**07. The dark behind a sheet is strong** | ADAPT | S
- Now: 0.58 black (`ui/colours.ts:41`). Google: 0.32 (C 3).
- Why: with levels (01) less darkness is enough, and the page stays in view.
- Do: 0.32 to 0.4 in light, checked in dark. The share panel over other apps keeps more, because the page behind it is unknown.

## 4. Controls

**08. Main and second buttons have the old shape** | ADAPT | S
- Now: main 56 high with radius 12, others 48 with radius 8, small ones 38. Padding 16, small 13 (`ui/button.tsx:48-53`). Text 16/22.
- Google: 40 high with padding 16, or 56 with padding 24. Round ends or 16; pressed 8 or 12 (C 4).
- Why: only looks. Size and place are already right.
- Do: full ends or 16 for the main one (choose one for the whole app), padding 24, text 16/24. Small ones 40. Keep 48 for normal ones. Pressed: change the corner at once, without a glide, if the owner wants it. Google itself uses a spring without bounce there "to prevent any bounce" (C 1e).

**09. Disabled buttons are grey on grey** | DO | S
- Now: a disabled main button becomes `muted` with grey text, the same as a second button that works (`ui/button.tsx:35,60`; `ui/icon.tsx:53` uses 0.35).
- Google: ground 0.10 and text 0.38 of the text colour (C 3, 4).
- Why: "Download" without a choice looks like another button, and people press it.

**10. Icon buttons that are on** | ADAPT | S
- Now: 48 x 48 with a 24 icon, which is right. A setting that differs is only a yellow point of 9 dp beside the icon (`features/saved/history-order.tsx:27-38`), 1.57:1 on white (calculated).
- Google: chosen gets a ground, and size S is 40 inside a target of 48 (C 5).
- Do: chosen ground (02) behind the icon in place of the point.

**11. "One of a few" has two looks, and one is the old one** | DO | M
- Now: `RadioChoices` is a grey box with a black part inside, radius 12 and 8, gap 4 (`ui/choice.tsx:125-146`), used for file type, sound, design. `WordTabs` with a yellow line is used for real tabs and also for choices: Video or Audio (`features/video/quality-picker.tsx:49`), speed, order and sleep (`features/listen/listening.tsx:115-135`, `features/watch/watch-options.tsx:152`), following (`features/lists/follow-form.tsx:72`).
- Google: connected buttons with gap 2, outer ends full, inner corners 8, the chosen one fully round (C 6). It replaces the segmented button. Used by Drive, Fitbit and Messages for two to five views (P 1, pattern 7).
- Why: today the same underline means "go there" in one place and "choose this" in another.
- Do: connected buttons for every choice of two to five that fits in the width; chosen in black as now, or in the pale tone with a tick. Words that do not fit go into a list. Underlined words stay only for parts of a page.

**12. Filters run out of the screen and cut words** | DO | S
- Now: the last word is cut without a sign, "For the weeker" (`home+sorted-light-390`), gap 24 (`ui/word-tabs.tsx:36`). They are words with a line 3 dp high.
- Google: filters are chips, 32 high, radius 12, chosen full with a tone, padding 16 (C 15). Tabs are 48 high with a 3 dp line in primary (C 10). Rows of chips that are cut off are named as a weakness of Seal (P 4).
- Why: collections beyond the edge are not found.
- Do: chips with a target of 48 for collections and status filters. On Saved let them wrap into two lines, or put "All collections" at the front when there are more than fit. The yellow line of 1.57:1 needs the bold word beside it, which it has.

**13. Switch** | DO | S
- Now: 46 x 28, knob 20 on and off, no line, nothing when pressed (`ui/switch.tsx:6-13`).
- Google: 52 x 32, line 2, knob 16 off, 24 on, 28 pressed, a 16 dp icon is optional (C 15).
- Why: the size of the knob is a second sign beside colour, for people who see colour poorly.
- Do: sizes and line as Google's. The knob glides without a bounce. Changing its size breaks "only the place moves": let it grow through scale, which is as cheap.

**14. Ticks and radio marks** | LEAVE the size, ADAPT the row | S
- Now: 24 dp, tick radius 6 (`ui/choice.tsx:15-17`). Google: 20 and 18, press area 40 (C 15).
- Leave 24, because it is easier to see and the row is the target. Do: chosen ground (02) and pressed ground (05) for the row, radius 12 to 16.

**15. Select opens a question in the middle** | ADAPT | M
- Now: a grey box with radius 8 that opens a dialog with a list (`ui/select.tsx:33-55`). The time of day is two such lists, hour and minute (`features/queue/time.tsx`).
- Google: a menu at the field, radius 16, items at least 44 high, 112 to 280 wide, chosen with radius 12 and a tick (C 13).
- Why: eye and finger stay in the place of the press.
- Do: menu for up to about seven values, a sheet for more (languages). For the time use Android's own time picker through the existing module, which also follows 12 or 24 hours. A menu that stays in the window needs its own work, so do it with 22.

**16. Text fields** | DO | S
- Now: 48 high, line 1, radius 8, and no change with focus except the cursor (`ui/text-field.tsx:13-20`). The label is a grey line above.
- Google: line 1, focused 2 in primary; body large (C 15).
- Do: line 2 in `ring` with focus, 56 high, the error text directly below in red. Yellow is too pale for a line on white.

**17. Search field** | ADAPT | S
- Now: about 52 high, line 2, radius 12, text 17 (`features/sites/link-field.tsx:33-70`). `find-light-390`.
- Google: 56 high, full, surfaceContainerHigh, no line, text 16/24 (C 14).
- Do: exactly that, with a line of 2 only for focus and for a link that is refused. Its contrast then comes from the ground (1.14:1), so the words in it must stay at 4.5:1. The field in "What Grabmux can do" and "Search the text" become the same part.

**18. Quality line in the share panel** | ADAPT | M
- Now: track 12, knob 32 with a ring, dots at each stop, words below, a tap at each stop (`features/share/quality-line.tsx:83-127`). Pictures `1 choose` and `5 small phone` of GM-332.
- Google: track 16, handle 4 x 44 (2 when pressed), gap 6 on both sides, value label 12 above the handle (C 9). `E` asks for steps, a tap on the track, the value above the finger, and TalkBack.
- Now missing: the value above the finger. The thumb covers the word below the chosen stop.
- Do: label above while the finger is down, track 16, gap 6. Keep the round knob: it is easier to see than a 4 dp line, and 44 high needs room the small panel lacks.

**19. Handles for a part of a video** | DO | S
- Now: bar 48 high, handles 10 wide with a target of 48, no value at the finger and no tap (`features/parts/part-range.tsx:22-76`). `video+open-options+open-part-light-390`.
- Google: value label 12 above the handle (C 9).
- Why: exact times are the purpose here, and they stand elsewhere on the page while the finger moves.
- Do: time above the handle that moves, a light tap when both handles meet and at both ends, gap 6 beside the handles.

**20. Place in a video** | ADAPT | S
- Now: line 4, knob 16, the same while it is pulled (`features/watch/position-line.tsx:73-95`). The time is shown large above, which is good.
- Google: YouTube Music's line becomes thicker when touched (P 3).
- Do: line 4 to 8 and knob 16 to 20 while pulled, through scale. Target is 48 already.

## 5. Lists and settings

**21. Settings are loose lines on white** | DO | M
- Now: a small grey heading and lines of 56 without ground or space at the sides (`ui/line.tsx`, `ui/line-button.tsx:22-35`). `settings-light-390`, `settings-dark-390`, `settings-light-820`.
- Google: rows of one tone, gap 2, outer corners 16, inner 4, padding 16, 56, 72 or 88 high, a small label above (C 8). It is the most shared pattern of Google's apps and the least criticised (P 1, P conclusion 1).
- Why: groups are found faster (E 4.8 supports containers around meaningful groups). For a box of its own per row it found no gain and more height, so the gaps of 2 are looks; one container with thin gaps is enough.
- Do: one part `RowGroup`, first in Settings. Ground `container` on the white page. No icons in front of the rows.

**22. Long values break beside the name** | DO | S
- Now: "On, 312 videos, 8.3 MB" stands at the right in two lines (`settings-light-390`; `ui/line-button.tsx`). With large text name and value share half the width each.
- Google: the current value is the second line, 14/20 in the quieter colour, and the row is 72 high (C 8; Chrome, P 3).
- Do: value below the name when it is longer than one or two words, always below from a text size of 130%.

**23. A switch line has two meanings on one row** | ADAPT | S
- Now: name with an arrow opens an explanation, the switch beside it switches (`ui/line.tsx:74-91`). Nothing marks where one ends.
- Google: rows with a switch have one meaning; where there are two, a line stands between them. I know this from Android's Settings, it was not checked in a source.
- Do: explanation as the second line where it has one sentence, and the whole row switches. Keep the arrow with a 1 dp line between only where a page follows.

**24. The same list in seven places looks different** | DO | M
- Now: Options (`features/video/option-steps.tsx`), "What Grabmux can do" (`features/guide/function-list.tsx`), Sites, About, Following (`features/lists/kept-lists.tsx:53`), Planned (`features/live/planned.tsx:26`), Unfinished downloads: lines with dividers, some with plain words below, some with arrows.
- Do: use `RowGroup` of 21 in all of them. In Following and Planned a group per list: title, facts, then its words.
- "What Grabmux can do": the arrow jumps by 90 degrees and the text unfolds (`function-list.tsx:84`). Google turns an arrow in a round ground (C 8, expandable item). Turn it with Short, which is rotation and as cheap as moving.

**25. Menus are long sheets of plain words** | DO | M
- Now: every three-dot menu is a sheet of rows 48 high (`ui/more-menu.tsx`), on Saved up to about 15 (`features/saved/saved-tile.tsx:142` and below). "Delete file" is last already, but it looks like all others, directly below "Copy link" and "Remove from list".
- Google: items at least 44, groups with radius 8 and gap 2 between (C 13). In sheets, secondary actions are grouped by meaning (P 1, pattern 10).
- Why: with 15 equal lines everything is read, and deleting lies one row beside harmless actions.
- Do: three groups: open and share; change (name, collection, text); remove and delete, last and with `destructive` for the words. Facts at the top under the title. Keep the words.
- From 600 dp width: a menu at the button (112 to 280 wide, radius 16) in place of a sheet across the screen. **Second step, L.**

**26. Saved without cards** | LEAVE
- Because pictures are the containers (P, conclusion 2). Drive's boxes around a list were taken out and put back (P 2).

**27. Drag to another place** | DO | S
- Now: the lifted row gets the page's colour and a 2 dp line in `border` (1.30:1), no shadow, radius 8 (`features/queue/reorder.tsx:206-216`).
- Google: radius 16, elevation 8, a colour of its own (C 8).
- Why: the row that is held is hard to tell from its neighbours, above all in light.
- Do: level `high`, radius 16, `boxShadow` of level 4. The rule against shadows bans glow and oversized ones; a soft one for something that is lifted is a fact about height. React Native draws `boxShadow` on Android 9 and newer (from memory, not checked).

**28. Choosing several** | ADAPT | S
- Now: tick on each picture, a 4 dp yellow frame on the chosen (`features/saved/choosing.tsx:64`), a dark bar with the count and words. `home+choose+ticked-light-390` is the same file as `home-light-390`, so I judged from the code and from `statuses+ticked-light-390`.
- Google: Photos shrinks a chosen picture and rounds its corners (from memory, not checked). Chosen in a list gets 16 corners and a tone (C 8).
- Do: keep tick and frame, because the frame is 1.57:1 on white but the tick is black on yellow. Add pressed state (05). Shrinking is optional and gives no gain.

**29. Tick area in search results** | DO | S
- Now: 40 wide (`features/search/search-panel.tsx:80`). Pictures radius 6, others 8 and 12; pressed ground without corners.
- Google: 48 (C 4, E 5.2). Video in a list 100 x 56 or 114 x 64 with radius 8 (C 8).
- Do: 48, and one size and corner for video rows: search, list, queue and last download have 104, 112 and other widths today.
- With this: the folder line under the Download button is 44 high (`features/files/save-folder.tsx:50`) and the handle of a long list 44 wide (`features/saved/scroll-handle.tsx:91`). Both to 48.

## 6. Navigation

**30. The chosen part is hard to see** | DO | S
- Now: only a darker, bolder icon and word (`pages/bottom-bar.tsx:139-155`). Every word in the bar is bold. `home-light-390`, `home-dark-390`.
- Google: a round mark of 56 x 32 behind the icon in secondaryContainer, icon 24, word 12/16 (C 10).
- Why: with three parts that are also changed by a swipe, "where am I" is asked often.
- Do: mark 56 x 32 in the tone of 02. It glides with the finger, because `usePassing` already says which part is next. While a download runs, the number replaces the icon (19/26) and needs a mark of 64 x 32.

**31. The bar floats without a ground** | ADAPT | M
- Now: 12 above the edge, with a 1 dp line and no shadow. Text and pictures run through beside and below it (`home-light-390`, `queue+streams-light-390`, `home-light-844`).
- Google: bar at the edge, 64 high, surfaceContainer (C 10). Google's floating toolbars have distance 16 and elevation 6 in the tokens (C 12). Fitbit removed its floating bar because it covered content; Photos keeps one because its content is pictures (P 2, P conclusions 3 and 4).
- Why: half lines of text between the bar and the Paste button are the most visible flaw in these pictures.
- Do: keep the places. Either (a) a solid ground from the top of the bar to the edge of the screen, in the colour of the page with a level of its own, or (b) stay floating with a level, a soft shadow and a fade to the page colour below. I advise (a) for Downloading and all text pages and see no reason for two kinds, so (a) everywhere. The room at the end of each page exists already (`useBarSpace`).

**32. On its side, the bar takes a quarter of the height** | DO | M
- Now: 64 plus 12 of about 390 dp (`home-light-844`). Notices, the listening line and the choice bar stack above it and take more.
- Google: icon beside the word in medium windows, mark 40 high (C 10).
- Do: under 480 dp height a bar 48 high with icon beside word, or a rail at the side (33). Never more than one line above it.

**33. Tablets and unfolded phones** | DO | L
- Now: the bar is 520 wide in the middle (`pages/bottom-bar.tsx:59`) and pages are a column of 640 or 680 at the left, with an empty right side (`queue-light-820`, `settings-light-820`; `features/app/page-layout.tsx:22`, `pages/downloading-page.tsx:28`).
- Google: a rail 96 wide from 600 dp, 220 to 360 expanded (C 10). One pane up to 839, two from 840 (`web-and-desktop.md`, table of window sizes).
- Do, first (S): put the column in the middle. Then (L): rail at the left with Paste at its top from 600 dp, and from 840 two panes: Settings with its groups and the chosen one, Downloading with now at the left and next at the right.
- "Places of things are fixed" was said about the phone. The rail moves the bar on tablets, so the owner has to agree.

**34. Titles while scrolling** | DO | S
- Now: on the three parts the title of 32/40 scrolls away and nothing stays, so search and settings are gone too (`features/app/top-bar.tsx:27-33`). On other pages the title stays, and content disappears below it without any edge.
- Google: surface at rest, surfaceContainer as soon as content is below (C 14), 64 high, title 22/28.
- Why: words cut by an invisible edge look like a fault. After four screens of Saved, search needs a way back up.
- Do: on pages with a fixed title, the tone changes softly (colour only, allowed by the motion rule). On the parts, a 64 high line with a 22/28 title, search and settings comes in when the finger scrolls back up. The second half is optional.

**35. Small things of the bar** | ADAPT | S
- Number: 18 high, 11/17, black (`pages/bottom-bar.tsx:251-268`). Google: 16 high, 11/16, red (C 15). Leave black, since red means a problem here. Set 16 high and 11/16.
- Word 12/17 to 12/16.
- Paste: radius 20 and icon 20. Google: 16, 24, text 16/24 (C 12). Take the icon of 24, and the corner from 03.

**36. The running line on other pages** | DO | S
- Now: 48 high, a number, a title, no change when pressed (`features/app/top-bar.tsx:70-98`). Fix with 05, and give it the same level as the listening line.

## 7. Surfaces above the page

**37. Sheets** | DO | S
- Now: corners 20, colour of the page, line 32 x 4 only 6 below the edge, 24 free at the top (`ui/sheet.tsx:112,244-246,309-311`).
- Google: corners 28, surfaceContainerLow, line with 22 (the website says 16) above and below, 72 free at the top, 56 from 640 wide (C 13).
- Why: with 24 free, a tall sheet looks like a page, and there is little room to press beside it.
- Do: 28, level `low`, 16 above the line, 56 free at the top (72 takes too much on small phones). On a picture at the top the line needs a dark ground or white: in `video-light-390` it is hardly visible.
- Opening: 300 ms with the present curve is close to Google's spring, which goes 1.5% too far (C 1b). Leave.

**38. Dialogs** | DO | S
- Now: corners 20, title 22/28, buttons under each other or beside each other as each dialog wants (`ui/dialog.tsx:88-95`; `features/saved/delete-dialog.tsx:17-20`, `features/queue/schedule.tsx:64-67`).
- Google: 28, surfaceContainerHigh, title 24/32, text 14/20 (C 13).
- Do: 28, level `high`, 24/32, text stays 16. One order for all: the safe or main one first and yellow, the others below it at full width. In "Stop this download?" and "Delete" this already holds. "Delete" gets the words in `destructive`.

**39. Notices at the lower edge** | ADAPT | S
- Now: 56 high, radius 20, black, above the bar (`ui/dark-line.tsx:15-21`).
- Google: 48 high (68 with two lines), radius 4, inverseSurface (C 15).
- Leave the size, because the action keeps 48 of room. Corner 16 from the scale. Hint, undo, news and choice bar should be the same part with the same corner; today a hint is a line above the videos and the choice bar a dark one, which is right for their meaning.

**40. Notices in the page** | DO | S
- Now: a box with a 1 dp line of 1.30:1, radius 12 (`ui/layout.tsx:59-64`). Do: level `container`, no line, radius 16, padding 16.

**41. Share panel** | ADAPT | S
- Now: picture with words on a dark shade, quality line, small buttons 38 high in a target of 48, Download that fills up (`features/share/filling-button.tsx`, `share-panel.tsx:169`). The life cycle (choose, go, progress, next steps) is what Android 17's recorder does (P 3).
- Google: P 3 warns of text on pictures. Here the shade is 0.9, so the words are readable.
- Do: corners 28 and level from 37, small buttons 40, value above the finger (18), chosen as in 11. The rest stays.

## 8. Progress and loading

**42. The progress line is almost invisible on white** | DO | S
- Now: yellow on `#eff1ed` is 1.38:1 (calculated), 4 high, no gap and no end (`ui/progress.tsx:30-42`). `queue-light-390`, `home-light-390`. The number beside it says the same, which saves it.
- Google: 4 high, gap 4, a 4 dp point at the end (C 11). WCAG 1.4.11 asks for 3:1 for parts that carry meaning (E 5.1).
- Why: outdoors only the number is left.
- Do: gap 4 and end point in the text colour, 6 to 8 high in the main place, and in light a track dark enough: `#7a827b` gives 2.52:1 with yellow. If 3:1 is wanted, the finished part must be black in light and yellow in dark, as `mark` already is. **The owner has to choose**, because the yellow line is a sign of the app.

**43. One download, four signs at once** | ADAPT | S
- Now, on Downloading: the picture gets its colours back, a yellow line crosses it, 63% in 32/38, and the same 63% with a line in the bar 100 dp below (`queue-light-390`).
- Google: Play draws progress around the picture, one object (P 3).
- Do: on Downloading itself the bar shows its icon and the mark of 30, not the number. On the other parts it stays as it is.

**44. Reading a link** | DO | M
- Now: title "Reading the video", a line that runs for 1400 ms and a text, in a small sheet that jumps to its full height when the answer comes (`ui/progress.tsx:55-79`, `features/video/panel-parts.tsx:39`; `loading-light-390`). Without motion only the text is left.
- Google: for waits under 5 seconds a changing shape, 48 with 38 inside, new shape every 650 ms (C 11). Placeholders keep the sheet from jumping; YTDLnis does this (P 4).
- Do: grey places for the picture, two lines of title and the rows of qualities at the height they will have, still and without shimmer. The text says what happens. Keep the running line. The changing shape is LEAVE: it is new code without a library, contradicts "never a game", and has no proof (E 7).

**45. Wavy line** | LEAVE
- Google: amplitude 3, length 40, flat up to 10% and from 95% (C 11). P advises it for the one running download. Here the picture itself is the progress, a reader called the wave "between cool and childish" (P 2), nothing shows that it helps (E 7), and it would run beside a program that already uses the processor.

**46. Waiting, paused and failed look the same** | DO | S
- Now: rows in Next have the same picture and words; failed has red text (`features/queue/next-row.tsx`; `queue+streams-light-390`). `queue+paused` and `queue+stopped` are the same file as `queue-light-390`, so paused was not seen.
- Why: `P` 4 names this as the weak place of Seal, where failures are filed under "Canceled".
- Do: a word before the facts in bold ("Paused", "Failed", "Waits for Wi-Fi"), pale picture for paused, and failed rows first or in a group of their own with level `container`. No coloured badges (house rule).

**47. Pictures that load** | ADAPT | S
- Now: a grey ground, then the picture appears; "No picture" as text (`ui/picture.tsx`). Good. In Saved the grey is 1.14:1 on white, which is enough for a place that is only waiting. Leave, but use level names.

## 9. Page by page

**48. Saved** | `home-*`, `saved-*`, `thousands-*`, `watched-*`
- Gaps 04, 05, 12, 25, 28, 30, 31, 34. The watched line on a tile has no track and 1.57:1 on light pictures: give it the dark track of `TAG` | DO | S
- The first picture goes from edge to edge, all others have corners of 12 (`features/saved/saved-tile.tsx:264`): LEAVE, a decision of the design.
- Choice of density as in Photos and Drive (P 3) | ADAPT | M, optional. Nobody asked for it; it would be a new function.

**49. The last download** | DO | S
- Now: "Open file", "Share" and "Hide" as plain words below a small picture (`features/downloads/last-download.tsx`; `downloading-light-390`).
- Google: the end offers the two sensible next steps as buttons (Quick Share, P 3).
- Do: Watch or Open as a second button with ground, Share the same, Hide as a word or an x. No yellow, since Paste is there. This needs the widened rule about grey boxes.

**50. Downloading and queue** | gaps 27, 29, 33, 42, 43, 46
- "Next" is a heading of 22/28 with "Start all" and three dots. "Cancel" and "Details" below the running video are plain words on the page: with 49, they become second buttons too | DO | S
- A list from a playlist has a 1 dp line at its left when open (`features/queue/next-group.tsx:99`): a ground with corners 16 around the whole group shows better what belongs to it | DO | S

**51. Following and Planned** | gap 24. Up to four plain words per list wrap into two lines (`features/lists/kept-lists.tsx:76-107`): keep "Show 3 new" and "Look for new", the others into the three dots | DO | S

**52. Video panel** | `video-*`
- Radio rows of 48 without ground, sizes at the right, Options as a line, fixed foot. Structure is what P 3 advises.
- Do: one group for picture qualities (21), chosen ground (02), Video and Audio as connected buttons (11), 56 high rows, places while loading (44). Folder and Download stay in view | DO | M

**53. Options, part, subtitles, presets** | gaps 11, 13, 19, 21. Presets are small buttons that turn black (`features/video/preset-bar.tsx:22`): chips as in 12 | DO | S

**54. List and channel panel** | `playlist+full-light-390`, `channel-light-390`
- "All", "None", "New ones", "Newest 10", "Newest 50" are five plain words beside a filter icon (`features/lists/list-choices.tsx:35-57`). Do: chips for the choices that exclude each other and one tick at the front for "All" | ADAPT | S
- Rows 76, picture 104 wide, no pressed ground: 05 and 29.

**55. Problems** | `problem-light-390`
- One message, one yellow button, then words of three looks: plain, row and underlined (`features/problems/failure-message.tsx:67-145`).
- Do: the message in a group with level `container`, main step yellow, the other steps as buttons with ground, "What this means" and "Log and report" as two rows of one group | DO | S
- Pages after a crash and at a failed start have padding 24 and no greatest width (`features/problems/crash-page.tsx:55`, `features/app/start-problem.tsx:19`, `damaged-start.tsx:25`): 640 in the middle | DO | S

**56. Empty pages** | DO | S
- Now: one grey sentence at the top on Saved, Downloading and Planned; only Following has a button (`features/lists/kept-lists.tsx:20-26`).
- Google: no number found for this in the three files; I judge it by the app's own rule of one next step.
- Do: heading 22/28, the sentence, one second button ("Paste a link", "What Grabmux can do"), at the same place on all four. No picture, no invented example.

**57. First start** | `first-light-390` | DO | S
- Now: logo lines, a title of 34/40, the notice about permission, then "I understand" as a plain word, much empty room, and a bar that already works below.
- Google: no good public example (P 3).
- Why: it is the first decision, and it has the weakest look on the page.
- Do: notice as a group with level `container`, "I understand" as the yellow button in full width near the thumb, and Paste not yellow until then, so that there is one main action. Afterwards say in one line how to share from another app.

**58. Watching** | `watched-light-390`, `watched-light-844`
- Bars at the top and bottom stay while the video runs, and go only with "Only the video" (`features/watch/watch-controls.tsx:42-121`). Shade 0.5 behind small words over a bright video can fall below 4.5:1 (assumed, depends on the picture).
- Google: YouTube hides controls, moved them away from round corners and no longer darkens a paused picture (P 3).
- Do: hide after 3 seconds of playing and come back with a tap, not with a screen reader or a keyboard. **Conflict:** a tap pauses today, and this is written in the table of touches. So ADAPT: keep the tap, let bars fade out while playing and return on pause | M
- Play sign of 72 on pause and solid side buttons: right.
- On its side, all buttons are one column at the right, which is good for the thumb.

**59. Listening** | `heard-light-390`
- Play and pause have the same round shape of 64, "-15 s" and "+15 s" are plain words, three rows of underlined words (`features/listen/listening.tsx:70-135`).
- Google: Recorder's play about half of the width with tall pills beside it, and a round play against an angular pause (P 1, pattern 6, and P 3).
- Do: play 72 x 72 round, pause with corners 20, jumping without a morph; 15 seconds as second buttons of 56; speed as connected buttons; order and sleep as rows with a value that open a list | ADAPT | M
- The line above the bar has no sign of how far the sound is (`features/listen/listen-line.tsx`): a line of 2 to 4 at its lower edge | DO | S

**60. Statuses** | `statuses-*`
- Pictures touch with 3 between and no corners, like Photos: LEAVE.
- The dark bar covers the last row and the note while something is ticked. Saved adds room for it (`features/saved/choosing.tsx:76-78`), Statuses does not (`pages/status-page.tsx:39`) | DO | S. This is a fault, not a matter of style.
- Filters as in 12.

**61. Search and several links** | `find`, `words`, `search`, `search+ticked`, `several`: gaps 17, 29 and 42. Recent words as rows of a group | DO | S

**62. Long texts, log and licence** | `text-light-390`
- `pages/text-page.tsx:17-28` has a header of its own with "Close" as a button and a 1 dp line, while all other pages have a back arrow at the left. Use the common title line, "Copy all" at its right | DO | S
- The text of a video has times underlined (`features/text/video-text.tsx:124`), which is right for a link.

## 10. Other sizes and other needs

**63. Text at 200%** | DO | M
- Now: greatest factors of 1.0 (number in the bar), 1.1, 1.25 (bar), 1.3, 1.5. The bar has a fixed height of 64. WCAG 1.4.4 wants it readable at 200% without loss (E 5.1).
- Do: bar words may stay at 1.3 where the name is also said by the screen reader, but tags on pictures (1.1 at `ui/picture.tsx:74`), the title of the share panel (1.3) and the percentage (1.3) should reach 2.0 with a wrap. Buttons beside each other go below each other. **Not seen:** there is no picture with large text, so take some first.

**64. Contrast** | DO | S
- Too low in light, all calculated: progress 1.38, lines around groups 1.30, yellow line under a chosen word 1.57 (has a second sign), yellow point on the order icon 1.57 (no second sign for the eye). The off switch's ground 3.96 and fields 3.96 pass 3:1. On `#eff1ed` that field line still has 3.48.
- Do: 10, 13 and 42 solve them. Add each new pair of level and text to the existing test.

**65. Dark theme** | ADAPT | S
- Now: page and sheet differ by 1.10:1 (calculated). `video-dark-390`, `settings-dark-390`.
- Do: comes with 01. Shadows are not seen in dark, so the level has to carry "lifted" in 27.

**66. Less motion** | LEAVE. Everything stops, as the rule says. Google keeps short changes of transparency (`web-and-desktop.md`); the pressed colour already does that here. Only 44 needs a sign that stays still.

**67. Haptics** | ADAPT | S
- Now: two kinds, "hold" and "pass", in eight places. Android: "less is more" (E 4.6).
- Do: add only the part handles (19) and the moment when a dragged row changes places, with Android's own weakest tick. Nothing for buttons and switches.

**68. Springs and changing shapes** | LEAVE
- Because the design says "nothing bounces", nothing proves a gain (E 4.7), and the shared parts would need a second motion system. What reads as new is reached with the corners, tones and sizes above. If the owner wants one place to try: the mark of the bar with 380 / 31.19 (C 1c), which goes only 1.5% too far.

## 11. Android itself

**69. Notification of a running download** | ADAPT | M
- Now: title, text, a plain progress line, one button, quiet channel, no colour (`WorkService.kt:170-199`, below `mobile/modules/grabmux-engine/`).
- Google: Live Updates stand at the top of the shade, on the lock screen and as a chip of up to 96 dp in the status bar. They need `POST_PROMOTED_NOTIFICATIONS`, `setRequestPromotedOngoing`, `setOngoing`, a title, a channel above IMPORTANCE_MIN and a standard, big text or progress style ([source](https://developer.android.com/develop/ui/views/notifications/live-update), read 2026-12-28). Under 7 characters the chip shows its whole text, so "63%" fits.
- **But:** the same page allows them only for what is ongoing, begun by the user and time-sensitive, and says that tracking a package is not. Downloads are not named on either side. A long queue in the chip is close to the package; a live stream that is being recorded fits better.
- Do now (S): `ProgressStyle` on Android 16 and newer, `setColor` with a dark tone of the brand so that the line is not the phone's own, the picture of the video as large icon, and "Pause" beside "Cancel" if the queue allows it. Live Update (S more) only for recording a stream and a download that the user started and that runs now, and only after the owner decided. Users can switch it off, and whoever is annoyed by it switches off all notifications.
- The end: `Notices.show` has text only. Add the picture, "Watch" and "Share" (P 3, Quick Share) | DO | M

**70. Preview of the page behind while going back** | LEAVE for now
- Now: off, with a reason in `docs/android/requirements.md` ("Swipe back"): React Native listens to it only from Android 16 on, and an app that handles Back itself shows no preview. `ReactActivity.java:29-39` still has that workaround. The app has its own swipe that follows the finger.
- Google: "We strongly recommend that you implement predictive back navigation as soon as possible" ([source](https://developer.android.com/guide/navigation/custom-back/predictive-back-gesture), read 2026-12-28). The preview does not run while an own callback is on.
- Later (L): since `SwipeAway.kt` can already move the upper page, Android's progress of the gesture could drive it from Android 14 on (assumed). At the first page the callback would have to be off, so that the home screen shows. Look again with each new React Native.

**71. App icon** | DO | S
- Now: yellow ground, front layer, and the same front layer as the one-colour version (`mobile/app.config.ts:30-34`). A one-colour icon uses only the transparency of the picture (from memory, not checked). If the front has two tones, the themed icon becomes one shape.
- Do: look at it on a phone with themed icons and make a layer of its own if the inside of the sign is lost. Not judged from a picture.
- Shortcuts have plain one-colour pictures; the usual form is a picture in a round ground (assumed). Check together.

**72. Start screen** | LEAVE. Logo 112 on the page colour in both themes (`mobile/app.config.ts:66-73`), and the app begins with the same colour.

**73. System bars** | LEAVE. The app draws behind them and sets the colour of the buttons (`app.tsx:130-150`). The strip below the bar needs its colour when 31 is done.

**74. A tile in Quick Settings or a widget for Paste** | LEAVE. Google's page names them for quick access, but it would be a new function, not a gap of the design.

## 12. Verified and assumed

**Verified by reading:** all code lines named here at `3c72abaa`; all 47 pictures and the six of GM-332; both Android pages; which pictures are the same file (md5): `home-light-390` = `home+choose+ticked` = `home+full` = `saved-light-390`, and `queue-light-390` = `queue+paused` = `queue+stopped`.
**Calculated:** all contrast values, with `review-phone/contrast.mjs`.
**Assumed and marked in the text:** 23, 27 (`boxShadow`), 28, 58 (contrast on video), 70 (own progress), 71.
**Could not be judged:** motion and pressed states as they feel (only from code), a real phone, foldables, text at 200%, TalkBack, the themed icon, the notifications as drawn by Android 16, choosing on Saved, a paused queue, the inner pages of Options for a part and subtitles (the pictures show them half way through their motion), and speed on cheap phones. Up and down buttons and "PC switched on" in the pictures come from the drawing tool.

## 13. Tickets in build order

Each can be merged alone. The first three carry the others.

| # | Title | Gaps | Size |
|---|---|---|---|
| 1 | Levels of surfaces, the pale chosen tone and the new corner scale, with the rules in docs/design | 01, 02, 03, 07, 65 | M |
| 2 | One type scale with names, and no other sizes in screens | 04 | M |
| 3 | One pressed state and a ring for keyboard focus on everything that can be pressed | 05, 06, 36 | M |
| 4 | Statuses: room below the last row while something is ticked | 60 | S |
| 5 | Targets of 48 in search results, folder line and list handle; one size for video rows | 29 | S |
| 6 | The bar shows clearly which part is open | 30, 35, 43 | S |
| 7 | The bar has a solid ground, and nothing shows through beside it | 31, 73 | M |
| 8 | Buttons: shape, padding, 40 for small ones, a clear disabled state | 08, 09, 10 | S |
| 9 | Switch, ticks and radio rows | 13, 14 | S |
| 10 | Text fields and the search field with focus | 16, 17, 61 | S |
| 11 | Groups of rows, first in Settings, with long values on a second line | 21, 22, 23 | M |
| 12 | The same groups in Options, functions, Sites, About, Following, Planned and Unfinished | 24, 51 | M |
| 13 | Connected buttons for one of a few, and chips for filters and presets | 11, 12, 53, 54 | M |
| 14 | Sheets, dialogs and notices: corners, level, room, one order of buttons | 37, 38, 39, 40 | S |
| 15 | Menus in groups, with deleting set apart | 25 | S |
| 16 | Progress line that can be seen in light (after the owner's choice) | 42, 64, 48 (watched line) | S |
| 17 | Video panel: group, chosen row, and no jump while reading a link | 44, 52 | M |
| 18 | Downloading: buttons at the end of a download, clear states, playlists as a group | 46, 49, 50 | M |
| 19 | A dragged row that is clearly lifted, with a light tick | 27, 67 | S |
| 20 | Values above the finger: part of a video, share panel, place in a video | 18, 19, 20, 41 | M |
| 21 | First start, empty pages, problem pages and long texts | 55, 56, 57, 62 | M |
| 22 | Titles that change their tone while content scrolls below | 34 | S |
| 23 | Listening: buttons, speed, and progress in the line | 59 | M |
| 24 | Watching: bars that leave while the video plays | 58 | M |
| 25 | Text at 200%: pictures first, then repairs | 63 | M |
| 26 | On its side: a lower bar, and columns in the middle on tablets | 32, 33 (first half) | M |
| 27 | Tablets: rail at the left and two panes (needs the owner's yes) | 33 (second half), 25 (menu at the button), 15 | L |
| 28 | Notifications: progress style, picture, next steps; Live Update after the owner decided | 69 | M |
| 29 | Themed icon and shortcut pictures on a real phone | 71 | S |
| 30 | Clean up: remove old sizes and corners, new pictures, docs | 47, all | S |

No ticket for 26, 28 (covered by 3), 45, 66, 68, 70, 72 and 74.

**Questions only the owner can answer:** the pale chosen tone (02), round or 16 dp corners for the main button (08), yellow or black for progress in light (42), solid ground or floating bar (31), rail on tablets (33), Live Updates (69).
