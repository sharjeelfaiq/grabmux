# Grabmux for Windows against Google's Material 3 Expressive: all gaps

Read on 2026-12-28. Judged is the app before the trial (commit `3c72abaa`), not the branch `trial-google-look`.

**How to read it**

- Rules: `BTN-4` and the like are IDs in `rules.md`. `C8` is section 8 of `components.md`, `W5.1` of `web-and-desktop.md`, `E4.2` of `evidence.md`, `P3` of `in-practice.md`.
- Code paths begin at `desktop/src/renderer/src/`, main process paths at `desktop/src/main/`. Line numbers are those of `3c72abaa`.
- Pictures `name-light-1280.png` are in `D:/code/_tmp/m3/pc`. My own are in `D:/code/_tmp/m3/review-windows/` (`shots` = contrast themes, `shots2` = zoom, wide and low windows, `shots3` = lowest window).
- Proof: **[seen]** in a picture, **[code]** read, **[measured]** calculated, **[tried]** done in the running app, **[assumed]** not checked.
- What I tried ran in the trial's finished build with a new test profile. I use it only for things that the trial did not touch, and say so where it matters: title bar and Settings lie where they lay before, only their shapes are new.
- **Windows** is named where it asks for something else than Google or adds something. Where it is missing, both agree or Windows has no rule.
- Size: small (up to about 3 files), medium (one shared part and its users), large (many screens, tests and documents).
- Fixed and not questioned: yellow `#ffc629`, Figtree, the words, the places of things. House rules win over Google: hovering changes only colour, underline or border, so Google's rounder corners on hover (LST-2) are left out everywhere.

## Broken today, whatever the look

These are faults for a user now. They come first in the build order.

### 1. A long menu is cut off in a low window
- **Where:** the three dots of a saved video, `ui/more-menu.tsx:37`; `shots3/low-menu.png` **[tried]**
- **Now:** in a window 440 high the menu begins at 4 and ends at 607. It does not scroll, so "Remove from list", "Delete file" and the facts are half or fully outside. The window may be 440 high (`window-size.ts`).
- **Google:** never cut off by the window (MNU-9); a scrolling menu always shows its scroll bar (MNU-11).
- **Windows:** the same; its own menus scroll.
- **Why:** with a mouse the last entries cannot be reached at all.
- **Small. Clearly do.** `max-height` to the window and `overflow: auto`, as `features/watch/watch-options.tsx:73` already has.

### 2. At 200% zoom in a small window, controls cover each other
- **Where:** title bar, panel, Settings; `shots2/zoom200-*.png` **[tried]**, 640 px wide = 320 CSS px
- **Now:** the link field is 32 px wide, Paste lies over the Settings button, the panel shows only its footer and no quality, and a setting's value is cut to one letter.
- **Google:** text can grow to 200% and nothing is clipped (TYP-14, ACC-2). WCAG 1.4.10: usable at 320 CSS px (E5.1).
- **Windows:** test at 100, 150 and 200% (W7). Scaling by Windows alone is milder: the smallest window stays 640 CSS px. The fault needs Ctrl and plus, which works because Electron's own menu is there **[tried]**.
- **Why:** people with weak sight get an app in which they can neither paste nor choose.
- **Medium. Clearly do.** Below about 480 CSS px: Paste without a fixed place beside the field, one pane in Settings, panel footer scrolls with the content.

### 3. Contrast themes: nobody can see what is chosen
- **Where:** parts in the title bar, All/Videos/Sound, sections of Settings, every grey choice box (theme, speed, file type, subtitles); `shots/hc-saved-*.png`, `hc-settings-*.png`, `hc-ticks-*.png` **[tried]**
- **Now:** no rule for `forced-colors` anywhere **[code]**. The choice is shown by a background only (`ui/word-tabs.tsx:6-8`, `ui/radio-choices.tsx:23`, `pages/settings-page.tsx:37`), and Windows removes those. All words look the same.
- **Google:** selection never by colour alone (ACC-3, STA-3). Google's own pages use borders in contrast themes (W4.5, W10).
- **Windows:** contrast themes must work and win over every brand colour (W5.1).
- **Why:** the theme, speed or page in use cannot be told.
- **Medium. Clearly do.** `@media (forced-colors: active)`: chosen = `Highlight` / `HighlightText` with `forced-color-adjust: none`.

### 4. Contrast themes: the switch is invisible and the tick can be
- **Where:** `ui/switch.tsx:9-20`, `ui/tick.tsx`, tick on saved pictures `features/saved/choosing.tsx:101`; `shots/hc-settings-light.png` (Notifications and Sounds have no switch), `hc-part-light.png`, `hc-ticks-dark.png`, `hc-choosing-dark.png` **[tried]**
- **Now:** track and knob are backgrounds, so nothing is drawn. The tick's line is fixed to `#121512` and disappears on a black theme.
- **Google:** switch has a 2 px outline when off (C15). **Windows:** wins completely.
- **Why:** settings cannot be read or changed by sight.
- **Small. Clearly do.** Border in `ButtonText`, knob and tick in `currentColor`.

### 5. Contrast themes: progress, ranges, fields and buttons have no edge
- **Where:** progress line `features/downloads/now.tsx:195`, waiting line `ui/progress.tsx:22-24`, "Only a part" bar `features/parts/part-picker.tsx:116-119`, link field `features/sites/link-field.tsx:58`, all buttons, the panel, the black line for several videos; `hc-downloading-light.png`, `hc-part-light.png`, `hc-panel-light.png` **[tried]**
- **Now:** none of them is drawn. "Download" and "Later" are bare words, the panel has no border, the bar for the part is an empty space.
- **Google and Windows:** whatever is separated by tone alone needs a real border (W4.5, checklist W10).
- **Why:** the main button no longer looks like one, and a part can be chosen only by typing.
- **Medium. Clearly do.** One place in `styles.css`: a transparent 1 px border on these parts, which Windows then colours, plus `Highlight` for progress.

### 6. A right click does nothing except while watching
- **Where:** saved videos, queue rows, last download, found videos. The only one is `pages/watch-page.tsx:120` **[code]**, on a saved video no menu opens **[tried]**.
- **Google:** right click opens the item's menu, and a visible button opens the same one (DSK-3, MNU-10). **Windows:** expects the same everywhere (W5.1).
- **Why:** it is the first thing a Windows user tries on a file.
- **Medium. Clearly do.** Open the existing menu at the pointer. Also Shift and F10, and the menu key. Needs a row in "Touches" of `docs/design/README.md`, which a test compares.

### 7. No Cut, Copy and Paste on a right click in text
- **Where:** link field, all text fields, and text that can be marked, like a video's text. No listener for `context-menu` in the main process **[tried: 0]**.
- **Google:** nothing special. **Windows:** the system's text menu, native (W5.1, W7).
- **Why:** pasting a link is the main act of this app, and many people paste with the right button.
- **Small. Clearly do.** `Menu.popup` with cut, copy, paste, select all.

### 8. Arrow keys do nothing in the three-dot menus
- **Where:** `ui/more-menu.tsx`, `features/saved/found-below.tsx`
- **Now:** opening a menu leaves the focus on the button, arrow down does nothing, only Tab moves. In the found list arrow down works, but Escape there drops the focus on the page and not back into the field **[tried]**.
- **Google:** Tab goes between parts, arrows move inside a list or menu, Enter activates (ACC-9). Closing returns the focus (ACC-7). **Windows:** arrows, first letters, Escape (W5.1).
- **Why:** thirteen presses of Tab to reach "Delete file".
- **Medium. Clearly do.** Focus on the first entry, arrows, Home, End, first letters, `role="menu"`.

## Colour and surfaces

### 9. Page, rows, menus, panel and questions are all the same white
- **Where:** `styles.css:11-19`; `settings-App-light-1280.png`, `saved-menu-light-1280.png` **[seen, measured]**
- **Now:** card on page 1.00 to 1 in light, 1.10 in dark. A menu over tiles is held only by a line of 1.30 to 1.
- **Google:** five container tones (C18: light N100, 96, 94, 92, 90 on N98; dark N4, 10, 12, 17, 22 on N6). Separation comes from tone first (ELV-2), and overlapping areas have different tones (COL-5).
- **Windows:** a base layer with a content layer on it, so the two agree.
- **Why:** the eye finds groups and floating parts without reading lines.
- **Large, because docs, a colour test, `window-colours.ts` and the phone share the table. Clearly do.** Four roles are enough: page, group ground, row, raised (menu, panel, question). Values that already pass: ground `#eff1ed` / `#181b19`, row `#ffffff` / `#262a27`.

### 10. Two names of colour roles are missing: "chosen" and "reversed"
- **Where:** `styles.css`, used by hand as `bg-foreground text-background` in `ui/radio-choices.tsx:23`, `features/saved/choosing.tsx:133`, `ui/tips.tsx:89`, `features/video/preset-bar.tsx:24` **[code]**
- **Google:** every colour is a role, never replaced by hand (COL-1, COL-11). Selected things use a container tone with its own text colour (C18: tone 90 with 10, dark 30 with 90), messages use inverse surface (COL-13).
- **Why:** without the roles, each screen invents its own sign, which is gap 11.
- **Small. Clearly do.** Chosen `#ffe7a3` / `#4d3d0a`: text on it 15.1 and 9.7 to 1, grey text 5.5 and 4.8 **[measured]**.

### 11. "Chosen" looks different in five places
- **Where [seen]:** yellow underline (title bar, tabs), yellow bar at the left (Settings), black box (choice boxes, presets), light grey (Settings button), nothing at all (chosen quality).
- **Google:** one language of selection: container tone, shape and a second sign (LST-4, NVR-9, GRP-8, CHP-6).
- **Windows:** one accent for selection in the whole app.
- **Why:** people learn once what "this one" looks like.
- **Medium. Clearly do.** Two signs are enough. Where I am (parts, Settings sections, Settings button): chosen tone. What I chose (filters, choice boxes, presets): reversed, as today. A chosen row: chosen tone plus its radio or tick.

### 12. Thin yellow signs are too weak on white
- **Where:** tab underline `ui/word-tabs.tsx:8`, Settings bar `pages/settings-page.tsx:37`, frame of a chosen picture `features/saved/choosing.tsx:77`, watched line `features/saved/saved-tile.tsx:82`, 9 px dot for a changed order `features/saved/history-order.tsx:22`, waiting line on grey **[measured]**
- **Now:** 1.57 to 1 on white, 1.38 to 1 on grey. In dark it is 12.2 and fine.
- **Google and WCAG 1.4.11:** 3 to 1 for graphics that mean something (CON-2). The house document says "Yellow never carries meaning alone".
- **Why:** on a bright screen the chosen tab is guessed from the grey of the others.
- **Small. Clearly do.** Use the role `mark`, which exists (black in light, yellow in dark), or a filled ground.

### 13. The page behind a panel or question is too dark
- **Where:** `styles.css:35`, 46% in light and 62% in dark; `panel-light-1280.png` **[seen]**
- **Google:** 32% (C3, DLG-10). **Windows:** about 30% **[assumed]**.
- **Why:** the saved videos stay readable, and nobody loses their place.
- **Small. Adapt.** 32% in light. In dark check it with the new panel tone, 40 to 50% may be needed.

## Corners, type and sizes

### 14. The corner scale has four steps of its own
- **Where:** `styles.css:40-44`: 6, 8, 12, 20; and a single 14 in `ui/switch.tsx:9` **[code]**
- **Google:** only 4, 8, 12, 16, 20, 28, 32, 48 and full (SHP-1). Outside minus padding = inside (SHP-2). Groups: small inside, large outside (SHP-3).
- **Windows:** 4 for controls, 8 for floating parts and questions. The window's own corners stay with Windows (W5.1).
- **Why:** taste, no measured gain (E8). It is the part people recognise as Google's.
- **Medium. Adapt.** 4 (words on pictures, inner corners of groups), 8 (rows), 12 (pictures, notices), 16 (groups, menus), 28 (panel, questions), full (buttons, link field, chosen section).

### 15. Fifteen text sizes, most of them bold
- **Where:** 13, 14, 15, 16, 17, 18, 19, 20, 22, 24, 26, 34, 40, 48, 52 px; semibold 71 times, bold 16 times **[code]**
- **Google:** a fixed scale (C17), five sizes are enough for one product (TYP-9), all text heavy means no emphasis (TYP-8). Heading 24/32, title 16/24, body 14/20, small 12/16.
- **Windows:** body 14, at least 12, or 14 when semibold (W5.1).
- **Why:** in Settings every name is semibold, so no heading leads.
- **Medium. Adapt.** 12, 14, 16, 22, 28, and one large size for first start and percentage (45). Base 14 or 16 instead of 15 needs the owner's eye, because 15 is on every screen. Sizes in rem (TYP-15).

### 16. Eight heights for controls
- **Where:** 36 button, icon button, field; 38 select; 40 parts, Settings button; 42 quality row; 44 link field, time field; 48 large button; 52 line; 56 field at first start **[code]**
- **Google:** 40 is the normal button (C4), rows 56/72 (C8), main button 56. **Windows:** 32. **Chrome on the desktop:** 36 (W2).
- **Why:** in "Default quality" and "File type" a select of 38 stands above a box of 44.
- **Medium. Adapt.** 40 for buttons, fields and selects, 36 only inside a menu or box, 48 for the main button of a panel, 56 for rows of Settings and quality.

### 17. Small targets for a finger
- **Where:** no rule for `pointer: coarse` **[code]**; three dots 36, menu entries 36, times in a video's text about 20 high.
- **Google:** 48 with 8 between (ACC-1), 44 for a pointer. **Windows:** touch screens are common on laptops; W3.4 decides 36 to 40 for the mouse and 48 with `pointer: coarse`. WCAG: never under 24.
- **Why:** on a touch laptop the three dots are missed.
- **Small. Adapt.** One media rule for buttons, icon buttons, entries and ticks.

## Buttons and states

### 18. Nothing shows that a button is being pressed
- **Where:** no `active:` in the whole window code **[code]**
- **Google:** pressed = 10% layer (C3) and corners from full to 8, or 12 for the large one (BTN-3, C4). **Windows:** a pressed colour for every control.
- **Why:** reading a link can take seconds. Without an answer people press twice.
- **Small. Clearly do** for the colour. **Adapt** the corners: allowed by the house rules, which speak of hovering, but `motion.css:14` says that a press never changes a shape. Owner's word needed.

### 19. A button that is off looks like a normal grey one
- **Where:** `ui/button.tsx:7`: `disabled:bg-muted`, the same ground as the quiet button; only the text is grey **[code]**
- **Google:** container 10%, text 38% of the text colour, no hover (C3). **Windows:** pale as well.
- **Why:** "Save" or "Add" looks as if it were on and does nothing.
- **Small. Clearly do.**

### 20. Button corners and the four kinds of button
- **Where:** `ui/button.tsx:7-22` (yellow, grey, plain word, underlined word) **[code, seen]**
- **Google:** fully round; filled, tonal, outlined, text in falling weight (BTN-2); a text button is never underlined (BTN-11), underline is for links (COL-10). **Windows:** 4 px corners; Material inside the window is accepted (W5.1).
- **Why:** an underlined word reads as "opens a web page", but "Save as preset" and "Reset choices" (`features/video/preset-bar.tsx:34-39`) change something here.
- **Small for the shape, medium for the words. Adapt.** Yellow, grey, plain. Underline only where a page or browser opens.

### 21. Several yellow buttons at once
- **Where [seen, tried]:** Paste is yellow on every page. Beside it "Open file" (Downloading), "Download" (panel), the step in a notice (`downloads` and `queue`), and **"Done" on every option page** (`features/video/option-steps.tsx:43`; `panel-subtitles-light-1280.png`), although each choice counts at once.
- **Google:** one filled button per page for the final action (BTN-1), at most one in a bar (APB-2). E4.1: one clearly largest main action helps.
- **Why:** "Done" looks like "Download". Some will think the download has begun.
- **Small. Clearly do** for "Done": grey. **Leave** Paste yellow, because it is the start of everything and its place is fixed.

### 22. Icon buttons: small icon, no filled form when on
- **Where:** `ui/icon.tsx:14,45`: button 36, icon 22, on = grey ground of 1.14 to 1 **[measured]**; favourite heart, sound, Settings
- **Google:** 40 with icon 24, filled icon when on, tooltip names the action (ICB-1 to 3, C5). **Windows:** icons 16 to 20.
- **Why:** an open menu or a favourite must be visible without colour.
- **Small. Adapt.** Button 40, icon 22 may stay, filled heart when on, chosen tone for Settings.

### 23. Focus ring: one line, two colours, and nested rings
- **Where:** `styles.css:72`; `keyboard-focus-light-1280.png`, `shots2/focus-paste.png` **[seen]**. The link field uses black or yellow, everything else blue. With the focus on Paste there are two rings, one in the other. Ring on yellow in dark: 1.24 to 1 **[measured]**.
- **Google:** 3 px ring in one colour (W3.5), optional 2 outside and 3 inside (C3). **Windows:** 2 px outside, 1 px inside in the opposite colour (W5.1).
- **Why:** on a picture or a yellow button the ring can vanish.
- **Small. Clearly do.** 2 px in `ring`, 1 px in the page colour between, the same for the link field.

### 24. No answer to "more contrast" without a contrast theme
- **Where:** no `prefers-contrast` **[code]**. **Google:** three levels, high = 7 to 1 (CON-7, CON-8).
- **Why:** few people on Windows, since a contrast theme covers most of them.
- **Small. Adapt, last.** Darker grey text and lines under `prefers-contrast: more`.

## Title bar

### 25. The bar is 64 high, the buttons of Windows are 40
- **Where:** `pages/top-bar.tsx:26`, `window/window-colours.ts:2` **[code]**
- **Google:** an app bar with search is 64 with a field of 56 (C14). **Windows:** 48 with a search field, its three buttons at full height (W5.1).
- **Why:** minimise, maximise and close hang above the middle, and 16 px of every page are lost.
- **Medium. Adapt: follow Windows.** Bar 48, overlay 48, parts and field 40. Changes `docs/design/README.md`, the test and the start of the panel (gap 41).

### 26. The bar does not fade when another window is in front
- **Where:** no `blur` or `focus` handling in `window/open-window.ts` or the page **[code]**
- **Google:** no rule. **Windows:** everything in the bar looks dimmed (W5.1). Only its own three buttons do so today **[assumed]**.
- **Why:** with several windows open one sees which takes the keys.
- **Small. Clearly do.** Grey text and logo at about 60% while the window has no focus.

### 27. Below 860 px the parts lose their words
- **Where:** `pages/top-bar.tsx:83-84`; `saved-light-560.png`, and at 200% zoom in a window of 1280 **[seen, tried]**
- **Google:** icon and label always (NVB-4, NVR-2). Google measured that hidden words made tasks harder (E2.4). **Windows:** labels may go when narrow.
- **Why:** half a screen on a laptop is 683 to 960 px. An arrow down could mean "download this".
- **Medium. Adapt.** Keep the words down to about 640 by shortening the field first (at 640 it is 185 px plus gaps **[tried]**, so the words need a second line in the bar or 12 px words under the icons).

### 28. Link field: shape, clear button, size
- **Where:** `features/sites/link-field.tsx:48-85`: 44 high, corners 12, at most 560 wide, no clear button **[code]**
- **Google:** 56, fully round, 360 to 720 wide (C14), a clear button when there is text (SEA-5, TXF-6). **Windows:** search box with a clear X.
- **Why:** after a search the old words must be marked and deleted by hand.
- **Small. Adapt.** Fully round, 40 high in the bar of 48, clear button inside. No magnifier, because the field is first of all for links. Words and Paste stay.

### 29. The found list is fine but floats loosely
- **Where:** `features/saved/found-below.tsx:40`: 8 below the field, one group, at least 344 wide, which is wider than a zoomed window **[code]**
- **Google:** 2 below, corners 12, groups with labels and a gap (C14, SEA-4), 240 high up to half the window.
- **Why:** "In Saved" and "Search YouTube" are two different things: one stays on the PC.
- **Small. Adapt.** A gap between the two groups, ground of gap 9, no minimum width.

## Settings and lists

### 30. Settings are loose lines without groups
- **Where:** `ui/line-button.tsx:6`, `pages/settings-page.tsx`; `settings-App-light-1280.png` **[seen]**
- **Now:** 52 high, no ground, 12 at the sides, ten equal lines from Theme to Updates.
- **Google:** segmented rows: ground in a tone, rows with 2 px gaps, outer corners 16, inner 4 (C8, LST-1 to 3); groups by meaning with a label (TAC-4, P1). **Windows:** cards of the same kind (W5.1), so both agree. E4.8: no proof that boxes help, but grouping by meaning does.
- **Why:** name and value are 400 px apart, and nothing leads the eye across.
- **Large. Clearly do**, and it is the least disliked part of Google's design (P, conclusion 1). Groups for "App": look, messages, connections (Sign-ins, Terminal, AI apps), version. New group names are words, so the owner decides them.

### 31. What unfolds is not attached to its line
- **Where:** `ui/line-button.tsx`, `ui/line.tsx`; `settings-unfolded-light-1280.png` **[seen]**
- **Google:** the open row takes surface container and its content belongs to it (C8). **Windows:** expander: one card that grows, one level deep.
- **Why:** with two lines open, one cannot tell which explanation belongs to which.
- **Medium. Clearly do**, together with 30.

### 32. The same small arrow for three different things
- **Where:** `ui/line-button.tsx:35`, `ui/line.tsx:72`: unfolds here, opens a panel or page, opens the browser ("Help, In your browser") **[seen]**
- **Google:** a trailing icon says what happens (LST-7). **Windows:** arrow down for unfolding, arrow right for a page, a sign with an arrow outwards for the browser.
- **Why:** nobody likes to be thrown into the browser by surprise.
- **Small. Clearly do.** Own icons in `shared/src/ui/common/icons.ts`.

### 33. A line with a switch has two meanings
- **Where:** `ui/line.tsx:60-75`: a press on the line unfolds, only the switch switches **[code]**
- **Google:** the label belongs to the switch (SEL-6), one kind of action per row (LST-9). **Windows:** its expander cards with a switch work exactly like this.
- **Why:** who wants to switch and presses the words gets an explanation first, one press more.
- **Leave as is, because** Windows users know it. A thin line between switch and arrow would help. **Small.**

### 34. Wide windows: everything hangs at the left
- **Where:** Settings 680 wide (`pages/settings-page.tsx:43`), text pages 720 (`pages/text-page.tsx:17`), Downloading 1400; `shots2/wide-settings.png`, `wide-downloading.png` at 1920, `functions-light-1280.png` **[tried]**
- **Google:** a single pane has a greatest width and is centred (LAY-6). **Windows:** one column up to about 1000 to 1100 (W3.3).
- **Why:** at 1920 half the window is empty at the right.
- **Small. Clearly do.** Centre the whole block (sections plus column), column 720. Saved keeps the full width, it is a grid.

### 35. Settings in a narrow window
- **Where:** `pages/settings-page.tsx:29`; `settings-Saving-light-560.png`, `shots2/zoom200-settings-640.png` **[seen, tried]**
- **Now:** the sections keep 128 px, the lines get what is left.
- **Google:** one pane under 600, the second from 840 (LAY table). **Windows:** its Settings hides the sections behind a page of their own.
- **Why:** the words of a line break or are cut, and the value is the part that gets lost.
- **Medium. Adapt.** Under 600 the sections become a row or a select above the lines.

### 36. Every list builds its own rows
- **Where:** queue, search results, playlist, several links, parts of a post, collections, sending, languages. Pictures 64, 72, 80, 96, 112, 144 and 224 wide; margins `-mx-2`, `-mx-3` or none; lines between or not **[code]**
- **Google:** the same row everywhere: picture 100 x 56 or 114 x 64 with corners 8, 12 gap, name 16/24, second line 14/20 (C8, LST-5).
- **Why:** a video in the queue, in a playlist and in search is the same thing.
- **Large. Adapt.** One `VideoRow` in two picture sizes, then move the lists one by one.

## Small controls

### 37. Switch: size, knob and outline
- **Where:** `ui/switch.tsx`: 46 x 28, knob always 20 **[code]**
- **Google:** 52 x 32, outline 2 when off, knob 16 off, 24 on, 28 pressed (SEL-2). **Windows:** 40 x 20 with a small knob that also grows.
- **Why:** the size of the knob is the second sign beside colour.
- **Small. Clearly do.**

### 38. Tick and radio
- **Where:** `ui/tick.tsx` 24 with corners 6; `ui/radio.tsx` 20; a third kind in `features/video/sound-picker.tsx:29`. No hover, no pressed **[code]**
- **Google:** box 18 with corners 2, radio 20, a round 40 layer behind (SEL-7), a parent box with "some" (SEL-4). **Windows:** 20.
- **Why:** three sizes of the same sign stand in one panel, and nothing answers to the mouse.
- **Small. Adapt.** 20 with corners 4, press area 40. "All" and "None" as words are clearer than a parent box: leave them.

### 39. Choice boxes: grey tray, and they break into two lines
- **Where:** `ui/radio-choices.tsx:18-23`; "Stop playing" puts "When this one ends" alone in a second line (`shots2/listen-large.png`, the trial did not touch it) **[tried]**
- **Google:** connected group: 2 px gaps, ends full, inside 8, pressed 4, the chosen one fully round (GRP-2, C6). It never breaks into a second line (GRP-7). For two to five choices.
- **Windows:** segmented control, the same idea.
- **Why:** a lone word in the middle does not look like one of five choices.
- **Medium. Clearly do.** One component for tabs and choice boxes. With more than four or long words: radios or a select.

### 40. Selects and text fields
- **Where:** `ui/native-select.tsx:9`, `ui/text-field.tsx:9`: 38 and 36 high, corners 8, line `input`; an error is only a red sentence somewhere below, except in the link field **[code]**
- **Google:** now fully round, tonal, without a line (TXF-1), an error replaces the help text and marks the field (TXF-4), 20 between fields (TXF-5). The older numbers in the code still say corners 4 at the top.
- **Windows:** 32 high, corners 4, line below. The list that opens is the system's.
- **Why:** a wrong time or number is told far from the field it belongs to.
- **Medium. Adapt.** 40 high, corners 12, keep the line of 3.96 to 1, `aria-invalid` with red line and sentence directly below. **Leave the opened list native**: it has keyboard, screen reader and contrast themes for free. Fully round is wrong for a field with a small arrow in a dense page.

## Side panel

### 41. The panel cuts through the title bar
- **Where:** `ui/panel.tsx:55`: begins at 44, the bar ends at 64; `panel-light-1280.png` **[seen]**
- **Now:** its edge runs through Paste. The buttons of Windows stay bright above the dark page **[assumed]**.
- **Google:** a side sheet covers the full height or lies below the bar; at most 400 wide (W3.1). **Windows:** nothing under or over its three buttons.
- **Why:** it looks like a mistake, and a press near Paste is uncertain.
- **Small. Clearly do.** Begin where the bar ends (gap 25), and leave the bar undimmed or dim all of it.

### 42. The scroll bar cuts the picture and the round corner
- **Where:** `ui/panel.tsx:57`; `panel-light-1280.png` **[seen]**: a strip of about 10 px with arrows runs beside the picture to the top.
- **Google:** no rule (W3.5). **Windows:** a thin line that grows under the mouse; leave it to Chromium (W5.1).
- **Why:** the first thing one sees of a video looks cut off.
- **Small. Clearly do.** Head and picture outside the scrolling part, or the strip below them. On pages add `scrollbar-gutter: stable`: it is `auto` **[tried]**, so pages jump sideways when they become long.

### 43. Too few qualities are in view
- **Where:** `panel-light-1280.png`: 2.5 rows at first use; `shots2/low-panel.png` two rows at 480 high; none at 200% zoom **[seen, tried]**
- **Now:** the footer holds the notice about permission (about 100 px), Download, Later and the folder. The same notice stands on Saved behind it.
- **Google:** the group that matters most gets the space (TAC-4). At most two groups, then one large button (P3).
- **Why:** quality is the one question of this panel.
- **Medium. Clearly do.** Show the notice in one place only, with a smaller picture while it is there. The rule stays beside Download, as the project demands.

### 44. The chosen quality has no ground
- **Where:** `features/video/quality-picker.tsx:110-122`: only the dot of 20 px differs **[seen]**
- **Google:** the whole row in a container tone with corners 16, radio as the second sign, segmented rows with 2 px gaps (LST-4, C8). E4.2: a list with sizes beats a slider, so the list stays.
- **Why:** it is the most important choice of the app and the only one without a clear sign.
- **Small. Clearly do.** Rows 48 or 56 high, the same for presets and languages.

### 45. A press beside the panel does not close it
- **Where:** `ui/panel.tsx:44` **[tried]**
- **Google:** a press on the dark page closes a modal sheet (SHT-3). **Windows:** light dismiss for panels without unsaved work.
- **Why:** people try it; the phone app does it.
- **Small. Adapt.** `closedby="any"` for the panel of a video and other panels without typing. Not where something was typed (name of a preset, follow a channel).

### 46. The panel while a link is read is almost empty
- **Where:** `features/video/panel-parts.tsx:35-37`; `shots/reading.png` **[tried]**: heading, two sentences, thin line; then everything appears at once.
- **Google:** content does not pop in, reserve its room or use a skeleton (TRA-10); under 5 seconds a loading indicator, longer a progress line (PRG table).
- **Why:** the jump comes just when somebody wants to press.
- **Small. Adapt.** Keep the place of picture and title in grey, still and without a pulse. Keep the line, because reading can take half a minute. The morphing shape brings nothing here (E4.5).

## Questions (dialogs)

### 47. Shape and title
- **Where:** `ui/dialog.tsx:24-26`: corners 20, title 20 bold, white with a line **[code]**
- **Google:** corners 28, surface container high, title 24/32, text 14/20 (C13). **Windows:** corners 8, title 20.
- **Why:** taste, no gain in use. It belongs to the same family as the panel.
- **Small. Adapt**, with gaps 9 and 14.

### 48. Yellow means "no" in one question and "yes" in the next
- **Where:** `features/saved/delete-dialog.tsx`: yellow "Keep the file" first; `saved/rename-dialog.tsx:49`, `queue/schedule.tsx:87`, `settings/backup.tsx:79`: yellow does it. All at the left. "Remove list" asks inside the panel (`lists/kept-panel.tsx:51-55`), a file in a question **[code]**
- **Google:** confirm at the far right, dismiss to its left (DLG-2). **Windows:** action left, safe button far right. W5.1: verbs on both, the same order everywhere.
- **Why:** people learn that yellow goes on. In the one question where it matters it does the opposite.
- **Small. Clearly do:** one order everywhere. My proposal: buttons at the right, action first, safe one last with the focus; for deleting both are grey, and only the action's words are red. The owner decides whether yellow stays on "Keep".

### 49. Three buttons in "Stop this download?"
- **Where:** `features/downloads/stop-dialog.tsx` **[code, tried]**
- **Google:** at most two (DLG-2). **Windows:** up to three.
- **Why:** two of the three answers stop the download, and the difference is about files.
- **Leave as is, because** all three answers are real, the words are clear and Windows allows it. Stack them in a narrow window. **Small.**

### 50. In a low window the buttons of a question can scroll away
- **Where:** `ui/dialog.tsx:24`, for example the sign-in question with steps **[assumed]**
- **Google:** title and buttons stay while the content scrolls (DLG-9), 56 to the edge.
- **Why:** a question without its buttons can only be left with Escape.
- **Small. Clearly do** after a check at 440 high.

## Menus and tooltips

### 51. Thirteen equal entries, "Delete file" right below "Remove from list"
- **Where:** `features/saved/saved-tile.tsx`; `saved-menu-light-1280.png`: 620 high, facts and path at the end **[seen]**
- **Google:** two or three groups with a gap of 2 and corners 8, entries 44 high with corners 4, icons 20, corners 16 outside, 112 to 280 wide (C13, MNU-2). **Windows:** groups with lines, the most used first, deleting last.
- **Why:** one entry apart are "gone from the list" and "gone from the disk".
- **Medium. Clearly do.** Groups: open and listen; name, favourite, collections; send, copy link, download again; remove and delete. Leave out icons: the house rule wants words, and Google does not demand them. Entries may stay 36 with a mouse (density, W3.4). Move the facts to the top or behind "Details" only with the owner's yes.

### 52. Options while watching: buttons, a switch and entries in one menu
- **Where:** `features/watch/watch-options.tsx:73-125`; `shots2/watch-options.png` **[tried]**
- **Google:** a menu entry does one thing, no switches or buttons in it (MNU-4). P2: frequent actions behind three dots are disliked.
- **Windows:** its own flyouts for sound and speed mix these things.
- **Why:** the menu is long, and speed is what people look for in it.
- **Leave as is, because** it is a flyout of settings and works. Give the two halves a gap. **Small.**

### 53. Tooltips
- **Where:** `ui/tips.tsx:4-6,89`: after 0.5 s, gone after 5 s, corners 8, 14 px, 6 away, always below first, cannot be pointed at **[code]**
- **Google:** corners 4, 12/16, 4 away, above first and below only under the title bar, gone 1.5 s after leaving (TTP-2, TTP-3). WCAG 1.4.13: stays until dismissed.
- **Why:** slow readers lose the text after five seconds although the mouse has not moved.
- **Small. Adapt.** Stay while the pointer rests on the button, 12 or 13 px, corners 4. The name with its key is right.

## Messages

### 54. Four looks for one kind of message
- **Where:** outlined boxes (`ui/notice.ts:3`), a filled one (`features/app/permission-notice.tsx:13`), a bare line "Added to the queue" (`features/queue/next-list.tsx:82`), a red sentence (`saved/saved.tsx:62`) **[seen]**
- **Google:** one container per kind: card in a tone, corners 12 (C15), error container for problems (C18). **Windows:** the info bar, with a sign for its kind.
- **Why:** one cannot tell at a glance whether something is news, a rule or a problem.
- **Medium. Clearly do.** One notice in a tone, one form for problems with a small icon, because red alone is not enough (ACC-3).

### 55. "Added to the queue" pushes the page down
- **Where:** `downloading-light-1280.png`, `shots/hc-downloading-light.png` **[seen]**
- **Google:** a short message at the bottom: inverse surface, 48 high, corners 4, one at a time, 4 to 10 seconds (C15, SNK-1 to 7). Content must not shift (TRA-10).
- **Why:** rows move under the mouse just before a press.
- **Small. Clearly do.** Show it in the place of the undo bar.

### 56. Three different bars at the bottom, each makes the page smaller
- **Where:** undo white with a line (`app/undo-bar.tsx:11`), several videos black (`saved/choosing.tsx:133`), listening white (`listen/listening.tsx:21`) **[code]**
- **Google:** snackbar in inverse surface, left or centred, not touching an edge (SNK-7). P2: people dislike what floats over content.
- **Why:** after removing a video while listening, two bars take about 110 px of a low window.
- **Medium. Adapt.** Undo becomes the message of gap 55: reversed, 48 high, at most 560 wide, above the listening bar. The other two stay fixed.

### 57. Undo is gone after 10 seconds
- **Where:** `shared/src/ui/common/undo-store.ts:23`; it waits while the pointer or focus is on it **[code]**
- **Google:** with an action it stays until used or dismissed (SNK-4). E4.4: enough time matters.
- **Why:** the only way back from a wrong removal is gone while somebody still reads.
- **Small. Adapt.** Stay until the next action, a change of page or Close. The work is only finished then, so check what deleting waits for.

## Downloading

### 58. The progress is a thin yellow line through a grey picture
- **Where:** `features/downloads/now.tsx:185-195`; `downloading-light-1280.png` **[seen]**
- **Now:** the picture is grey at the right and coloured at the left, 4 px yellow between, percentage 40 px.
- **Google:** 4 px line, track with a gap of 4, stop dot (PRG-4 to 6). Play Store draws the progress around the picture of the thing (P3), the same idea. E4.5: keep percentage, size, time left; no proof that a wave helps.
- **Why:** on a yellow or bright picture the line is lost.
- **Small. Adapt.** Keep the picture, it is Grabmux's own sign. Add a dark line of 2 px beside the yellow one, so that it has 3 to 1 on every picture. No wave.

### 59. "Cancel" and "Details" are bare words under the text
- **Where:** `now.tsx:113-120` **[seen]**
- **Google:** the first action beside a running thing is tonal, the rest text (BTN-2).
- **Why:** stopping is the one thing to do here, and it has no edge that shows where to press.
- **Small. Adapt.** Cancel grey, Details plain.

### 60. Queue: no sign that rows can be moved
- **Where:** `features/queue/reorder.tsx:42`, `next-row.tsx:25`: no handle, the hand appears only when held, the held row gets a line of 1.30 to 1 **[code, measured]**
- **Google:** the dragged row in a container tone, raised, with corners 16 (C8), slightly see-through (DSK-2), a click alternative (ACC-10: exists in the menu). **Windows:** drag at once, the place shows.
- **Why:** nobody finds it. The function list is the only hint.
- **Medium. Clearly do.** Rows in the form of gap 36, a visible handle of six dots, held row in the chosen tone. Then `docs/design` "Touches" stays right.

### 61. Empty pages are one grey sentence in the corner
- **Where:** `pages/downloading-page.tsx:44-48`, `features/saved/saved.tsx:66-70` **[seen, code]**
- **Google:** one task per page with space around it (USE-1, USE-4). No page about empty states was read. **Windows:** a sentence in the middle.
- **Why:** a new user sees a nearly blank window and one pale sentence.
- **Small. Adapt.** Title size, in the middle of the free area, with the button that helps ("Show all" for an empty filter). No drawing.

### 62. Nothing is drawn until the lists are loaded
- **Where:** `pages/home-page.tsx:29` returns nothing **[code]**. How long it lasts with a long list: **[assumed]** short.
- **Google:** under 200 ms nothing, then a sign (PRG table).
- **Why:** a blank page at the start looks like a fault.
- **Small. Adapt.** Measure with a long history first. Do nothing if it stays under 200 ms.

## Saved

### 63. "Watch" on the first picture looks like a button and is not one
- **Where:** `features/saved/saved-tile.tsx:72` **[seen]**: the whole picture is the button.
- **Google:** an element looks like what it does (LST-7: a trailing sign is not a button). Text on a picture needs a ground (CRD-5), which it has.
- **Why:** the other pictures do the same without the word, so it seems to do something else.
- **Small. Adapt.** A play sign as on the watch page, or give the tag the look of the duration. Words are fixed, so ask before removing it.

### 64. The bar for several videos holds six to seven equal words
- **Where:** `features/saved/choosing.tsx:133-172`: Show in folder, Send to phone, Collections, Remove, Delete, All, Cancel **[seen]**; in a narrow window it breaks into two or three lines.
- **Google:** few actions, the rest in an overflow menu (BTN-9, TLB-7), count and close at the start, a clear colour for the mode (TLB-4).
- **Why:** "Delete files" stands between harmless words and can move when the line breaks.
- **Medium. Adapt.** Cancel (X) and the count left, All beside them, then two or three words, Remove and Delete last with a gap or behind three dots when narrow.

### 65. Frame around chosen pictures
- **Where:** `choosing.tsx:77,86`: 4 px yellow frame, round mark of 26 **[seen]**. In light the frame has 1.57 to 1.
- **Google:** selection with two signs (CHP-6, STA-3). Photos makes the picture smaller, which the house rules allow only without hover.
- **Why:** on a bright picture in the light theme the frame is hard to see from a distance.
- **Small. Clearly do.** Frame in `mark`, or yellow with a dark inner line. The round mark stays.

### 66. No frame of the mouse over several pictures
- **Where:** no such code **[code]**. **Google:** Ctrl, Shift, dragging, Ctrl and A (DSK-5). **Windows:** Explorer does it.
- **Why:** choosing twenty neighbours is quicker with one movement.
- **Leave as is, because** dragging a picture already gives the file to another program, and Ctrl, Shift and Ctrl+A work. **Large** for little.

## Watching

### 67. A white bar above a black stage
- **Where:** `watch-light-1280.png` **[seen]**
- **Google:** the page and its bar share a tone (APB-6). **Windows:** its media player is dark all over.
- **Why:** the brightest thing beside a dark film is the title bar.
- **Small to medium. Adapt.** `color-scheme: dark` for the bar on this page, and `setTitleBarOverlay` in the same colours.

### 68. Buttons on the picture: three sizes, half see-through
- **Where:** `pages/watch-page.tsx:49-82`: 48 at the side, 36 for up and down, back, sound and play without a ground; off = 40% see-through **[code, seen]**
- **Google:** equal importance, equal size (ICB-5), 40 or 56 (C5); no outlined or bare buttons on video (BTN-10). P2: see-through controls draw the steadiest complaints.
- **Why:** over a bright film the buttons without a ground cannot be found.
- **Small. Clearly do.** All 40 or 48, solid dark ground. "Off" keeps its ground and fades only the icon.

### 69. "Whole screen" is hidden behind the three dots
- **Where:** Options, double click, F and F11 **[code]**
- **Google and Windows:** at the lower right in every player; P2: frequent actions behind three dots are disliked.
- **Why:** the usual place in every player is empty, and a double click has to be known.
- **Small. Adapt.** One more button beside the time. It is a new place, so the owner decides.

### 70. The position slider is the browser's own
- **Where:** `ui/position.tsx:22`, used while watching and listening **[code]**. In the light listening panel its empty track is black, and the heart is a black circle (`listening.tsx:67`; `shots2/listen-large.png`) **[tried]**
- **Google:** track 16, handle 4 x 44, gap 6, value shown while dragging (C9, SLD-2 to 4). YouTube keeps a thin line that grows (P3).
- **Why:** a thin line of the browser is hard to grab, and the time under the pointer is not told.
- **Medium. Adapt.** Own drawing for the native control: line 6, handle 4 x 24, gap 4, press area 40, time above the handle while dragging, colours from the theme. Google's full height would cover the film.

### 71. "Only a part": the two ends
- **Where:** `features/parts/part-picker.tsx:108-139`: bar 44, ends 12 wide in black, times below **[seen]**
- **Google:** value at the handle only if it does not stand elsewhere (SLD-4). It stands below.
- **Why:** nothing is missing for the user.
- **Leave as is, because** it is larger and clearer than Google's slider. Only gap 5 and the corners apply. **Small.**

## Problems, first start, system

### 72. The page of a problem has two headings and four kinds of button
- **Where:** `features/problems/problem.tsx:15`, `failure-message.tsx`; `problem-light-1280.png` **[seen]**
- **Google:** one filled button, then tonal, then text (BTN-1, BTN-2); an error in the error container with an icon (C18, TXF-4); neutral words (TEX-6).
- **Why:** somebody who is stuck needs one next step.
- **Small. Clearly do.** One heading, one yellow step, others grey, "What this means" and "Log and report" plain.

### 73. The taskbar forgets a failed download
- **Where:** `window/taskbar.ts:9`: cleared at every kind of end **[code]**
- **Google:** nothing. **Windows:** red for a problem, yellow for paused **[assumed]**.
- **Why:** who works in another program does not learn that a long download has failed.
- **Small. Adapt.** `mode: 'error'` until Grabmux is in front.

### 74. Zoom and reload work but nobody is told
- **Where:** Electron's standard menu is active: Ctrl with plus, minus and 0, Ctrl+R, Ctrl+Shift+I **[tried]**. None is in the list of keys **[code]**. In the installed app: **[assumed]** the same.
- **Google:** shortcuts are listed on a page (ACC-11). **Windows:** Ctrl and wheel or plus is common.
- **Why:** zoom is the help for weak eyes, and nobody finds it.
- **Small. Adapt.** Name zoom in the list of keys. Take out Ctrl+R in the installed app if a reload loses typed text (**[assumed]**).

### 75. First start
- **Where:** `pages/home-page.tsx:36-50`; `first-light-1280.png` **[seen]**
- **Google:** display type 45 or 57, one large field and button (TYP-2, USE-1). Now 52, field 56.
- **Why:** nothing is missing for the user.
- **Leave as is, because** it does what Google asks: one task, one yellow button, much space. Only the shared parts change (field shape, sizes, notice). **Small.**

## Google's advice that should not be followed here

| Google | Here | Because |
| --- | --- | --- |
| Rail from 600 px (NVR-1) | Parts in the title bar | Fixed; a rail is for 3 to 7 places, here are 2 |
| Side sheet without a dark page for options (DSK-7) | Modal panel | It holds one decision that ends in Download |
| Rounder corners on hover (LST-2) | Colour only | House rule |
| Springs that overshoot, 350 to 650 ms (MOT-4) | 83, 167, 250 ms | Windows expects them (W5.1), and the design says "nothing bounces" |
| Wave and morphing shape (PRG-7) | Straight line | No proof, and a reader called it childish (E4.5, P2) |
| Radio for up to 5, more in a menu (SEL-5) | 8 qualities as a list | E4.2: list with sizes is best |
| Value below the name (P3, Chrome) | Value at the right | Windows does it so, and the column is short |
| Floating toolbar (TLB-2) | Fixed bars | People dislike covered content (P2) |
| Split button for Download and Later | Two buttons | Both words stay visible |
| Hand only on links (Windows) | Hand on all buttons | Google's web does it so; no function depends on it |
| Mica and accent colour of Windows | Own solid colours | Optional in W5.1, and yellow is fixed |
| Density choice for the grid (P3) | One size | A new function, not part of the look |

## Already right

- **Windows at the edges:** its own three buttons with Snap, live recolouring, native tray menu, notifications, file dialogs, close question, one-click installer with the system's own boxes. Smallest and starting size, remembered place.
- **Keys:** Escape closes the top layer, the focus returns after panels and menus, Ctrl, Shift and Ctrl+A choose, back button of the mouse, tooltips only on buttons without words and with their key.
- **Colour:** text at least 4.5 to 1 in both themes, field lines at least 3.38 to 1, text on yellow 11.7 to 1. Hovering is nearly as strong as Google's 8% layer (1.12 against 1.18 in light, 1.24 against 1.26 in dark) **[measured]**.
- **Lists:** quality as a list with sizes, long lists drawn in part with the place kept, pictures without cards, title and age below the picture.
- **Progress:** percentage, time left, digits of equal width, taskbar, a finished download offers its next step, "Saved" gets a dot.
- **Motion:** at most 250 ms, nothing bounces, the parts change at once without a sideways slide (TRA-1), everything stops with "Animation effects" off.
- **Dropping:** a frame around the window and a click alternative. **Undo** instead of a question for what can come back. **Choice boxes** already follow "outside minus padding" (12, 4, 8).

## Proposed tickets, in build order

Each one can be built, tested and shown alone. Every ticket that changes a colour, size or touch also changes `docs/design/README.md` and its test.

| # | Title | Gaps | Size |
| --- | --- | --- | --- |
| 1 | Menus fit into every window and work with arrow keys | 1, 8 | medium |
| 2 | Right click opens the menu of a video, and the text menu in fields | 6, 7 | medium |
| 3 | Everything can be read and used in the contrast themes of Windows | 3, 4, 5 | medium |
| 4 | Colour roles for ground, row, raised, chosen and reversed | 9, 10, 13 | large |
| 5 | Corner scale and text scale | 14, 15 | medium |
| 6 | Buttons: shape, pressed, off, sizes and kinds | 16, 18, 19, 20, 22 | medium |
| 7 | One focus ring with two lines, and larger targets for touch | 17, 23 | small |
| 8 | One look for "where I am" and "what I chose" | 11, 12, 39, 65 | medium |
| 9 | Switch, tick, radio, field and select | 37, 38, 40 | medium |
| 10 | Title bar of 48, dimmed when inactive, words when narrow | 25, 26, 27, 28, 29 | medium |
| 11 | Settings in groups, with attached unfolding and clear arrows | 30, 31, 32, 33 | large |
| 12 | Wide and narrow windows and 200% zoom | 2, 34, 35 | medium |
| 13 | Panel below the bar, more qualities in view, chosen row, quiet "Done" | 21, 41, 42, 43, 44, 45, 46 | medium |
| 14 | Questions: shape, one order, fixed buttons | 47, 48, 49, 50 | small |
| 15 | Menu of a saved video in groups, Options and tooltips | 51, 52, 53 | medium |
| 16 | One form for notices, problems and short messages with Undo | 54, 55, 56, 57, 72 | medium |
| 17 | One row for a video in every list | 36 | large |
| 18 | Downloading: line on the picture, buttons, handle, empty page | 58, 59, 60, 61, 62 | medium |
| 19 | Saved: choosing bar and the "Watch" tag | 63, 64, 66 | medium |
| 20 | Watching: dark bar, equal buttons, whole screen, position slider | 67, 68, 69, 70, 71 | medium |
| 21 | Taskbar on a failure, list of keys, more contrast, first start | 24, 73, 74, 75 | small |
| 22 | Clean up, new pictures for documents and website | none of its own | small |

Tickets 1 to 3 do not depend on the look and could be published at once. 4 and 5 must come before 6 to 20. 10 comes before 13, because the panel begins where the bar ends.

**Needs the owner's word:** corners that change on a press (18), body size 14 or 16 (15), names of new groups in Settings (30), yellow on "Keep the file" (48), facts in the menu (51), the "Watch" tag (63), a new button for the whole screen (69).

## What I could not judge

- **Contrast themes were imitated** with Chromium's `forced-colors`, light and dark. The four themes of Windows itself, and its three window buttons in them, were not opened.
- **Not tried:** a screen reader, a touch screen, a real mouse for the feel of hover and dragging, scaling by Windows itself, two screens.
- **Not seen in a picture, only read in the code:** playlists, search results, following a channel, collections, sending to the phone, text of a video, sign-in, crash page, recording. Their gaps are those of the shared parts (36, 40, 48).
- **The installed app:** whether Electron's standard menu is there as in the development version.
- **Google's side sheet page and the specs of text fields** were not read by the research, so gaps 41 and 40 rest on the layout pages and the newer guideline text.
