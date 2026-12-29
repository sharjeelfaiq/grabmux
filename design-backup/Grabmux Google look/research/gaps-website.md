# Website grabmux.app against Material 3 Expressive: gaps

State: 2026-12-28. Judged is the new version that is not live yet (`D:/code/_tmp/site266/website`). Section 9 lists what only the live website has.

## 1. How to read this

- **Now** names a picture or a file with its line. `home-light-390` and the like are in `D:/code/_tmp/m3/web-new`. Names that begin with `o-`, `q-`, `t-`, `u-`, `v-` or `w-` are my own, in `D:/code/_tmp/m3/review-website`. Code paths start at `website/src/`.
- **Google** names a source. `BTN-1` and the like are IDs in `rules.md`, `C 6` is section 6 of `components.md`, `W 3.3` is section 3.3 of `web-and-desktop.md`, `E 4` is `evidence.md`.
- **Verdict:** DO = clearly do. ADAPT = take the part that helps. LEAVE = as is, with the reason.
- **Size:** S = one or two files. M = one shared part and the places that use it. L = several parts or a change of layout.
- **Proof:** [seen] in a picture, [measured] in a browser, [calculated] from values, [code] read, [assumed] not checked.
- **Fixed and not questioned:** yellow `#ffc629`, Figtree, the facts on the pages, static pages, no new library, the story with 3D pictures, docs with side bar and search, the connected PC/Phone switch, the yellow end. House rules win over Google: hovering changes only colour, underline or border.

**In one paragraph.** The new version is sound. No page scrolls sideways at 320 px, nothing jumps while loading, and headings and landmarks are in order. Five things are broken and should be repaired before anything is restyled (01 to 05). After that, four changes do most of the work: narrower text (06), a way to see what can be pressed (07), a quieter mark for the open page (09), and one family of buttons (21). The rest follows from those or is polish.

**Google's own websites are quiet** (W 2): large type, one filled button, plain surfaces, short fades and almost no springs. So this list asks for less movement and more order, and for no phone look.

## 2. Broken today, whatever the look

**01. The guide menu on a phone opens without a visible way out** | DO | S
- Now: the menu covers the whole screen and scrolls to the open guide (`script/docs.ts:71-79`). Close is not sticky (`app/docs.css:550`). On `/docs/report-a-problem`, Close ends 1198 px above the window, on `/docs/keep-a-file-small` 604 px. [measured], `v-menu.png`
- Google: a full-screen part has a close button that stays (DLG-9, SHT-3).
- Why: there is nothing beside the menu to press. An iPhone has no back button that closes it [assumed]. The visitor sees 39 guides and no Close.
- Do: Close in one sticky row with the search field.

**02. Contrast themes of Windows: the link field is invisible, buttons have no edge, choices are not shown** | DO | M
- Now: the field for a video link at the end of the start page is an empty place, and nobody can know that it is there. `Download for Windows 11` is blue text without a shape. The PC/Phone switch, the steps, "Docs", the open guide and the mark in "On this page" do not show what is chosen. The download panel, notices, code blocks, site tiles and step numbers have no edge. No rule for `forced-colors` exists. [seen], `w-fc-end`, `w-fc-switch`, `q-fc-home-0`, `u-consent-1280fc`, `o-fc-download`, `o-fc-sites`
- Google: everything held together only by tone needs a real border (W 4.5). Selection is never shown by colour alone (ACC-3).
- Do: a transparent 1 px border on buttons, the field, grounds and tiles, which the browser then colours. The open page and the chosen option get `Highlight`.

**03. A link to a heading lands under the bar on phones and tablets** | DO | S
- Now: `/docs/install-on-windows#check-the-file` puts the heading 56 px from the top, and the sticky bar ends at 67 px. 11 px of the heading are covered. [measured], `q-anchor390`. Cause: `scroll-padding-top: 24px` plus `scroll-margin-top: 32px` (`app/app.css:25`, `app/docs.css:175`).
- Google: nothing covers what was jumped to (ACC-12 says it for focus).
- Do: one value for the height of what sticks, used by both. It has to change again when the top bar stays (23).

**04. Half of the first screen is empty until the 3D scene is ready** | DO | M
- Now: as soon as the script runs, the still pictures are hidden (`app/home.css:117`), and the scene fades in once it is loaded (105-116). With slow 4G the space is empty from 0.8 s to 2.6 s, with fast 4G from 0.5 s to 1.2 s [measured on a fast PC; an old phone needs longer, assumed]. `home-light-1280`, `home-light-390`. The first still is also `loading="lazy"` (`components/story.tsx:37`).
- Google: the first picture is in the page from the start, never faded in, and loaded with priority (W 4.6). Content does not pop in (TRA-10).
- Do: the first still stays until `data-ready`, then the scene takes its place. It weighs 24 KB. Load it with `fetchpriority="high"`. Its view has to match the first frame of the scene [not checked].

**05. "Report a security problem" is missing in the footer** | DO | S
- Now: the live website and `origin/main` have it (`website/src/components/page.tsx:126` there). The branch of the new version does not. [seen, code]
- Why: it came to `main` with GM-299, and it can get lost in the merge.
- Do: keep it when `main` is merged, and let a test look for it.

## 3. Foundations

**06. Text is too wide** | DO | S
- Now, characters per line at 1280 [measured]:

| Page | Average | Longest | At 768, average |
|---|---|---|---|
| Release notes | 90 | 99 | 58 |
| Download, privacy, terms, licences, about | 87 to 91 | 93 to 98 | 56 to 68 |
| Guides | 79 to 84 | 90 to 93 | 94 (longest 108) |
| Sites, test results | 77 to 79 | 83 to 84 | 91 |

- `/connect` and 404 have no limit at all: `/connect` reaches 96 characters at 768.
- Google: 40 to 60 at every width (TYP-13, W 3.3). It allows up to 120 on large windows with more line height, while the web standard for accessibility says at most 80 (W 3.3). With a line height of 1.55, 80 is the honest limit.
- Why: the eye loses the next line. This is the cheapest gain on all pages.
- Do: `components/parts.tsx:41` from 66ch to 48ch, `app/docs.css:18` and `:486` from 700 and 740 to 560 px for text. Tables, pictures and code keep the full 700. `app/home.css:784` and `app/app.css:247` as well.
- Careful: `web-and-desktop.md` suggests `60ch`. In Figtree one `ch` holds about 1.33 characters, so 60ch would give 80. 48ch gives about 64 and 560 px about 66 [calculated].

**07. One grey for everything, so nobody sees what can be pressed** | DO | M
- Now: `#eff1ed` is the ground of pressable site tiles, Before and Next, and the menu button. It is also the ground of notices, code, step numbers, the "/" sign and the footer, which cannot be pressed. [seen, code] `docs/design/README.md` says "Muted: what can be pressed".
- Google: five steps of surface with a meaning each (C 18, COL-4), separation comes from tone first (ELV-2).
- Why: a grey "1" beside a step looks like a small button.
- Do: keep `muted` for what can be pressed. Everything else gets a new role `ground`: `#f7f8f5` in light, `#181b19` in dark, with a line in `border`. Grey text on it has 6.3:1 [calculated].

**08. Colours written by hand** | DO | S
- Now: 25 lines in the three style sheets hold a raw value. `#121512` alone stands in `app/app.css:181,192,233` and `app/home.css:820,843,847`, the dark band has four of its own (667-731). [code]
- Google: every colour is a role (COL-1).
- Do: roles for "on yellow", "night" and "on night", which half exist (`app/app.css:20-22`). Values inside the drawn app screens may stay, because they copy the app.

**09. The open page is the loudest thing on the screen** | DO | M
- Now: a black block (white in dark) for "Docs" in the top bar and a second one in the side bar, both stronger than the yellow Download. `docs-light-1280`, `u-consent-1280`. `app/app.css:140`, `app/docs.css:114`. [seen]
- Google: the open place is a quiet container tone plus a second sign (LST-4, NVR-9, C 10). The filled button is the loudest (BTN-1).
- Why: the eye goes to where you are instead of to what you can do.
- Do: the role "chosen" with normal text, in weight 600 as the second sign. The website takes its colours from the Windows app, so it is the same tone. **The two other lists differ:** Windows proposes `#ffe7a3` and `#4d3d0a`, the phone `#ffefbf` and `#4a3d12`. One has to be picked first. The PC/Phone switch stays black, because that is a choice and no place.

**10. Eight corner values** | ADAPT | S
- Now: 4, 5, 6, 7, 8, 10, 12 and 20, plus one that grows with the window. The drawn app screens have their own and may keep them. [code] The switch has 10 outside, 4 padding and 7 inside, which should be 6.
- Google: 4, 8, 12, 16, 20, 28, 32, 48 and full (SHP-1). Outside minus padding is inside (SHP-2).
- Do: 4 (key signs, inner corners), 8 (rows of the side bar), 12 (code, notices, pictures), 28 (large panels), full (buttons, search, switch) if the owner agrees in 21. The same table as in the apps.

**11. Twenty-seven text sizes** | DO | M
- Now: 15 fixed sizes and 12 that grow with the window, without the drawn app screens. The h1 reaches 76 on the start page, 72 on text pages and in the story, 52 in the docs and on About. `h1` lines stand at 1.01 to 1.05. [code, measured]
- Google: 15 steps, and five are enough for one product (TYP-9). Headings about 1.2 line height, text 1.5 (TYP-11). Text pages of Google's own sites: h1 36 to 72 (W 6).
- Do: seven names: display 57 to 72, page title 36 to 52, heading 28, sub-heading 20, text 17, small 15, label 14. h1 of all text pages like the docs. Line height of large headings 1.08 to 1.15. 17 for text may stay, since Google's 16 is no better for reading.

**12. Letter sizes ignore the visitor's own setting** | DO | S, with 11
- Now: every size is in px, none in rem. [code] Someone who sets larger text in the browser sees no change. Page zoom works.
- Google: rem on the web (TYP-15), text can grow to 200% (TYP-14).

**13. Nothing shows that a button is being pressed** | DO | S
- Now: no `:active` rule in any file. [code]
- Google: pressed is a 10% layer of the text colour (C 3, STA-1), and corners become smaller (BTN-3).
- Why: a press on "Open in Grabmux" can take a second until the browser asks. Without an answer people press again.
- Do: the colour. On yellow that is about `#e7b427` [calculated]. Corners: only if the owner allows it for the apps too.

**14. Hover colours can stick on a touch screen** | DO | S
- Now: 9 of 12 hover rules on a guide stand outside `@media (hover: hover)` [measured]. That they stay after a tap is known behaviour of phones, not tried here [assumed].
- Do: put them inside it.

**15. Focus ring** | ADAPT | S
- Now: 2 px, blue, 2 px away, dark on yellow. Seen and good: `t-focus-home`, `t-focus-end-dark`. In the dark band of the light theme it has only 3.02:1 [calculated], and chosen radio parts get their ring by separate rules.
- Google: 3 px (W 3.5).
- Do: 3 px and the light ring in the dark band. `.without` needs `--color-ring` of the dark theme.

**16. No answer to "more contrast"** | ADAPT | S
- Now: no `prefers-contrast` rule. [code] Lines have 1.30:1, grey text 6.7:1.
- Google: three levels, the highest with 7:1 (CON-7, CON-8).
- Do: text colour for grey text, `input` for all lines.

**17. Two sets of times, own curves, and `linear` for colours** | ADAPT | S
- Now: 83, 167, 250 ms with a mouse and 100, 200, 300 on touch, three own curves, colours `linear` (`app/app.css:74-99`). [code]
- Google: colour and opacity 150, 200 or 300 ms with the effects curves, position with `.27, 1.06, .18, 1` in 350 or 500 ms (C 1, W 4.2). No hand-written values (MOT-7).
- Why: small gain for the visitor, but one table instead of six numbers.
- Do: effects 150 and 200, standard spatial 350. No curve that overshoots, since `docs/design` says "nothing bounces". The story keeps its own movement.

**18. The yellow line takes 520 ms and repaints the page** | ADAPT | S
- Now: between start page, docs and other pages a line crosses the whole window and uncovers the new page with `clip-path` (`app/app.css:351-393`). From guide to guide it is a soft fade. [code] `docs/design/README.md` says the line crosses the top, the code crosses the full height.
- Google: a change of the top level is a quick fade out and in (TRA-1, TRA-5) and simple (TRA-3). Animate only place and opacity (W 4.6).
- Why: whoever reads five pages waits 2.6 seconds for lines. How smooth it is on a cheap phone was not measured.
- Do: keep the line, because it is the owner's idea and the sign of the product. 300 ms, and only 4 px high at the top with a fade of the page below, which is what the design text says. The owner should see both.

**19. Breakpoints and margins are not Google's** | ADAPT | M
- Now: 359, 600, 640, 768, 899 and 1199. Side margin 20 at every small width. [code] Release notes are hidden up to 640, though there is room from about 480. The side bar starts at 900, so at 840 (`o-guide-840`) the guide menu is one grey button across the window.
- Google: 600, 840, 1200, 1600, margin 16 below 600 and 24 above (LAY-1, W 3.1).
- Do: 600, 840 and 1200, set once in `@theme`. Margin 16 and 24. Side bar from 840, with 240 px and a gap of 32, which leaves 520 px for text. At 1600 nothing has to change, because a capped and centred page is what Google asks for (LAY-6).

**20. Small targets for a finger** | DO | M
- Now, in px [measured]: footer 31, "On this page" 30, list of all guides 34, links to messages 20, Copy 36, consent 41, side bar on a phone 43, switch 43, "Open in Grabmux" 43, top bar 45, site tiles 45, Close 47.
- Google: 48 with 8 between, 44 with a mouse (ACC-1, DEN-1). The web standard needs 24 (W 3.4), so nothing is forbidden today.
- Do: one rule with `pointer: coarse` that brings lists, footer, bar and buttons to 48. Links inside a sentence stay as they are.

## 4. Parts on every page

**21. Buttons: eight heights and six looks** | DO | M
- Now: heights 55, 52, 47, 46, 45, 43, 41 and 36. Corners 7, 8 and 10. Looks: yellow, black on yellow, black in the bar, grey, white on grey (Copy), with a thick line (consent). [measured, seen]
- Google: 32, 40 and 56 with side padding 12, 16 and 24 (C 4). Filled, tonal, outlined, text in falling weight (BTN-2). Fully round, and Google's websites use round buttons 40 to 50 high (W 2).
- Do: three heights: 56 for the main action, 48 for "Open in Grabmux", Allow and No thanks, 40 for the bar and Copy. Three kinds: filled (yellow, or black on yellow), tonal, outlined. One component.
- Owner: round or 8 px? The phone and Windows lists ask the same. All three have to answer alike.

**22. On the download page, "Download" in the bar looks like a real download button** | DO | S
- Now: as the open page it turns from yellow into black, exactly like the two buttons that load a file. It leads to the page you are on. `download-light-1280` [seen], `app/app.css:140-148`
- Google: the open place has the chosen tone and never the look of an action (NVR-9, NVR-11).
- Do: solved by 09. On this page the word stands in the chosen tone.

**23. The top bar scrolls away, and the story hides every action for six screens** | ADAPT | M
- Now: `.top` is not sticky (`app/app.css:107`). The story is 5580 of 9583 px high at 1280 x 900, that is 6.2 screens [measured]. In that time no Download, no Docs and no way back is in view.
- Google: the bar stays, has the page colour at the top, and gets a tone once something is under it (APB-6, C 14).
- Do: sticky on all pages, 64 high, with a line or `ground` after scrolling. The canvas then begins below it. In the docs the side bar and "On this page" start 64 lower, and gap 03 needs the new height. On a phone, bar plus guide menu would take 131 px, so there only one of them stays: the guide menu.

**24. Three yellow buttons in the first screen** | ADAPT | S
- Now: two equal yellow buttons and a yellow Download in the bar. `home-light-1280` [seen]
- Google: one filled button per page (BTN-1), at most one in a bar (APB-2). One clearly largest action helps (E 4.1).
- Do: the two for Windows and Android stay equal, by the owner's decision. On the start page, Download in the bar is tonal.

**25. Footer: ten loose links in one row** | ADAPT | S
- Now: one row that breaks at will, 31 px high, 15 px text. "Release notes" is there twice on wide windows. `t-connect-1280` [seen]. On short pages a white strip is left below it: 30 px on `/connect`, 154 px on 404 at 1280 x 900 [measured].
- Google: related things in groups with a title (TAC-4), equal places in a list (LST-5).
- Do: three short lists: "Grabmux" (About, Release notes, Sites, Test results), "Help" (Docs, Report a problem, Use GitHub instead, Report a security problem), "Legal" (Privacy, Terms, Licences, Source code). The page fills at least the window.

**26. Notices of different weight look the same** | DO | S
- Now: a known fault of the program (`components/known-problem.tsx`), a broken site, "good to know" in guides and the rule about permission are all the same grey box without a sign. On the download page the permission rule is boxed and the bot check beside it is not. `download-light-1280` [seen]
- Google: one form per kind. A problem uses the error container with an icon (C 18, TXF-4), a note a quiet container (C 15).
- Why: "Downloads fail today" must not look like a tip.
- Do: two kinds. Problem: `destructive` as a 4 px edge and a small sign of our own. Note: `ground`. On the download page both or none in a box.

**27. The question about counting visits** | ADAPT | S
- Now: a strip of 95 to 168 px at the bottom, two equal buttons. It hides neither download button at 390. `u-consenthome-390`, `u-consent-1280` [seen, measured in a test build]. Buttons 41 high with a 2 px line. The strip is 98% solid, so text shines through faintly (`u-consent-390`).
- Google: nothing for consent. Snackbars and sheets are a wrong match, because this has to stay (SNK-4) and must not block (DLG-1).
- Do: buttons of the new family, outlined, 48 high, still equal. Fully solid on all pages but the start page, where the 98% has a technical reason (`script/visits.ts`, comment in `ask`). Corners 0, since it spans the window (SHP-9).
- Keep: both answers equally loud, no closing cross, nothing loaded before a yes.

## 5. Start page

**28. No way past the story with the keyboard** | DO | S
- Now: "Skip to the content" leads to the start of the story (`components/page.tsx:76`), and nothing leads to its end. [code, `t-skip`]
- Google: no rule for this found. The web standard asks for a way past long parts [from memory].
- Do: a second skip link "Skip the story" at its first caption, visible with focus, to "In the app, it takes three steps".

**29. A caption touches the phone picture at 1280** | DO | S
- Now: `story3-1280`, with captions of `min(350px, 27vw)` (`app/home.css:125`). [seen]
- Do: move the scene to the right or make this caption narrower between 1200 and 1400.

**30. First screen with reduced motion** | DO | S
- Now: at 1280 the h1 breaks into four lines, the two buttons stand on top of each other, and the still is cut off straight at its lower edge. `o-home-rm-1280`, `t-focus-home` [seen]. With motion the same screen looks right.
- Google: less motion changes the movement and never the layout (RED-1).
- Do: the same column widths as with motion, and a still that ends in the page.

**31. PC/Phone switch** | ADAPT | S
- Now: a grey box with corners 10 and a black part with 7, each option 41 to 43 high. `t-steps-1280` [seen], `app/home.css:463`
- Google: this form is retired. A connected group has two parts with a gap of 2, outer corners full, inner 8, the chosen one fully round (OLD-1, GRP-2, C 6), over the full width on a phone (GRP-4).
- Do: that form, 40 high with a 48 target, chosen black as today. Full width at 390. The radio buttons below it stay, because they work without a script.

**32. The words of the steps do not follow the switch** | DO | S
- Now: with PC chosen, step 1 says "On a phone, tap Share where you watch the video", and step 3 "On a phone it goes on while you use other apps" (`components/three-steps.tsx:7,17`). `t-steps-1280` [seen]
- Google: a connected group switches the view, so everything in the view belongs to it (GRP-3).
- Do: a second sentence per app, taken from facts that exist in the guides. The two sentences above then show only for the phone.

**33. The steps do not look like something to press** | ADAPT | S
- Now: three headings, grey when not chosen, black when chosen. The answer jumps open without a movement, while the picture beside it fades. `app/home.css:426-459` [code, seen]
- Google: the chosen item has a ground and a second sign (LST-4), and an opening part shows where it comes from.
- Do: the chosen step on `ground` with the bold heading. The answer fades in with 150 ms. The movement of the panel with 350 ms and the 1400 ms of the yellow line may stay, because they show how the app works.

**34. "What you can save": links that do not look like links** | DO | S
- Now: each row leads to a guide, and only an underline on hovering says so (`app/home.css:613-625`). On a phone nothing does. `home-light-390` [seen]
- Google: hovering is never the only way (DSK-1, DSK-4). Links are underlined (COL-10).
- Do: underline the name always, as in the rest of the text. Hovering makes the line thicker, as `text-link` does. No arrow.

**35. Questions** | ADAPT | S
- Now: rows of 65 px with a 10 px arrow, no reaction to the mouse, the open one looks like the closed ones. `t-faq-1280`, `t-faq-390` [seen], `app/home.css:748-792`. The code opens it softly in Chrome and at once in Safari and Firefox (W 4.1).
- Google: an expandable row has a trailing round button area, and the open one gets a container tone (C 8).
- Why: no proof exists that boxes beat lines here (E 4.8), so keep the lines.
- Do: arrow 24 in a 40 px round area, the area turns `muted` on hovering, the open answer on `ground` or with its question in bold. Arrow turns in 200 ms.

**36. The field "Open in Grabmux"** | DO | S
- Now: without focus it is an empty white box on yellow, with no edge and no hint inside. After a wrong link the answer appears in the same 15 px as the help text, right above it. `aria-invalid` is set, but nothing shows it. `t-field-390`, `t-field-1280` [seen], `app/home.css:827-859`
- Google: a field has a visible edge or fill (TXF-1), a label that stays (it has one, TXF-3), and an error that takes the place of the help text, with a sign (TXF-4).
- Do: a 1 px edge in `#121512` around the white box, corners full with the button inside. With an error: a 2 px edge in a dark red (`#7a1610` has 6.9:1 on yellow [calculated]), the message in weight 600 with a sign, and the help text hidden.

**37. Buttons at the end that name no action** | DO | S
- Now: "For Windows" and "For Android" (`app/page.tsx:241-246`). `t-field-390` [seen]
- Google: a button is a verb with 1 to 3 words (TEX-11). The house rule says the same.
- Do: "Get it for Windows" and "Get it for Android", or the words from the top of the page.

**38. Everything below the story stands on the same white** | ADAPT | S
- Now: steps, savings, sites and questions follow each other with 72 to 136 px above and below each, up to 272 px of white between two. `o-home-rm-1280` [seen]
- Google: related content in containers, and tone separates regions (TAC-4, ELV-2). Two hero moments at most (TAC-7), and the story is one.
- Do: put "In the app, it takes three steps" on `ground` over the full width. Use 96 as the largest space, which is 192 between two. No cards.

## 6. Download page

**39. Words of the two buttons** | DO | S
- Now: "Download Grabmux 1.6.0" says nothing about Windows, "Download Grabmux 1.0.0 for Android" breaks into two lines at 390 and 820 (`app/download/page.tsx:37,46`). `download-light-390` [seen]
- Google: one line, never wrapped (BTN-5).
- Do: "Download for Windows 11" and "Download for Android", the same words as on the start page. Version, size and date stand below, where they already are.

**40. The checksum cannot be copied with one press** | DO | S
- Now: the guides have a Copy button, this page has none, although it has three long texts to copy (`components/parts.tsx:94`). It also uses another monospace face than the guides. [seen, code]
- Google: no rule for this found. My reason: the same thing should look and work the same on every page.
- Do: the block of the guides on both pages. The page needs the small script of the docs. `vercel.json` allows scripts only on named addresses, so `/download` has to be added there. That is a decision about safety headers, not only about looks.

## 7. Docs

**41. Search** | ADAPT | S
- Now: 49 px high, corners 8, no sign that it is a search but "Find a guide". The clear cross is Chrome's own blue one. The field stands 4 px to the right of the logo (`app/docs.css:43`). `q-search1280`, `u-consent-1280` [seen]. On a phone it is behind the guide menu.
- Google: fully round, 56 high, search sign in front, own clear button, the text says what is searched (SEA-1, SEA-5, SEA-6, C 14).
- Do: fully round, 48 high, `muted` as fill, a sign of our own at the left, a cross in the text colour, no 4 px. On `/docs` itself the field stands above the list on a phone, because people come there to look for something (SEA-8). Answers below 200 ms and "Nothing found" with a way to tell us are good already.

**42. The guide menu covers a whole tablet** | ADAPT | S
- Now: from 600 to 899 the menu of short words fills the window, with rows 730 px wide. `v-menu768` [seen]
- Google: a panel of at most 400 at the edge from 600 on, with a dark page behind (NVR-4, C 13, SHT-5).
- Do: 360 px wide at the left, `scrim` of 32% behind, closes with a press beside it. Below 600 it stays full.

**43. "On this page"** | DO | S
- Now: the mark is a 2 px line in yellow with 1.57:1 on white [calculated]. It exists only in guides and only from 1200 px. `/sites` with 19 headings, `/reliability` with 6 and the help pages for messages have none, because they pass no headings (`components/docs-page.tsx:88`). `sites-light-1280` [seen]
- Google: 3:1 for signs that mean something (CON-2). What is revealed or moved at each width? (LAY-7)
- Do: the role `mark` (black in light, yellow in dark). Headings from all docs pages. Below 1200 a closed "On this page" below the title, only for pages with four headings and more.

**44. Uneven steps, and two kinds of numbers** | DO | S
- Now: the last step of every numbered list stands 14 px below the one before it, all others 6 (`space-y-1.5` in `components/parts.tsx:52` against `app/docs.css:233`). `u-consent-1280` [seen]. The download page has plain numbers, the guides grey tiles.
- Do: 12 between all steps, and one component. The tiles become round and lie on `ground`, so they no longer look like buttons (07).

**45. Commands and code** | ADAPT | S
- Now: Copy is 36 high, both buttons on a page are called only "Copy", and at 390 a heavy scroll bar lies in the block. `guide-light-390` [seen, measured]
- Google: equal words on one page get a longer spoken name (ACC-6).
- Do: 40 high, 48 on touch, spoken name "Copy the command" plus the heading. `scrollbar-width: thin`.

**46. Before and Next** | ADAPT | S
- Now: two grey boxes with "Before" and "Next" in 14 px. `q-quality390` [seen]
- Do: they can be pressed, so `muted` is right. Corners 16 outside and 4 inside, gap 2, as a connected pair (SHP-3), and the pressed colour of 13. Only worth it together with 21.

## 8. Other pages

**47. Which sites work** | DO | M
- Now: 17 sites, each with the lists "Works" and "Does not work" with the same bullets. 10,578 px at 390, that is twelve and a half screens. `sites-light-390` [seen, measured]
- Google: compare in rows with the same place for the same fact (LST-5), a sign besides the words (STA-3).
- Why: a visitor asks "does my site work, and only the sound?" and has to read sentences.
- Do: one table at the top: site, video, sound only, sign-in, with the words Yes, No and Optional, from `@app/sites`. Below it the details as they are, "Does not work" in grey with a dash in place of the bullet. Plus 43.

**48. Release notes** | ADAPT | S
- Now: one version has 23 links to guides in one paragraph with up to 99 characters per line. No list of versions, although there are six. `releases-light-1280` [seen, measured]
- Do: the links as a list in two columns from 600 px, or below the point they belong to. "On this page" with the versions (43). A filter for PC and phone is not worth it with six versions.

**49. Privacy, terms, licences** | ADAPT | S
- Now: `/privacy` has seven parts on 5045 px at 390 and no list of them. Text width as in 06. The table of servers stands well on a phone. `t-privacy390` [seen]
- Do: "On this page" for `/privacy` only. `/terms` and `/licences` stay.

**50. Page not found** | ADAPT | S
- Now: one sentence with three links. `missing-light-1280` [seen]
- Google: an empty page offers the next step as a button (BTN-1, USE-1).
- Do: "Look in the docs" as tonal, "Go to the start page" as outlined button. No picture.

**51. Connect a phone** | ADAPT | S
- Now: with a code, one yellow button and one sentence for the case that nothing opens. `t-connect-390` [seen]. That is right. Without a limit for the text (06). On a PC it also says "this phone".
- Do: 06 and 21. On wide windows with a mouse add "Open this page on your phone." only if the owner sees people arriving there on a PC.

## 9. Only on the live website

These go away when the new version goes live. No tickets.

- The top bar takes two rows on a phone.
- One long Help page without search and side bar.
- Lines as decoration at the top right of every page.
- Five lines of lead text on the start page.
- Steps drawn as a bar with equal parts.
- The table that compares PC and phone is too narrow on a phone.
- The field for a link has two frames.
- The two downloads stand in grey cards.
- The text is as wide as in 06.

## 10. Leave as is

| Google | Here | Because |
|---|---|---|
| Navigation rail or bottom bar (NVR-1, NVB-2) | Top bar with three links | A rail belongs to apps (W 3.2, W 10) |
| One filled button (BTN-1) | Two equal ones for Windows and Android | The owner's decision, and both are the same action |
| Show the right app first | Windows before Android, also on a phone | Needs a script that reads the device, on pages that have none. "For Android" is one press away |
| Springs that overshoot (MOT-4) | None | "Nothing bounces", and Google's own sites hardly use them (W 2) |
| Rounder corners on hover (LST-2) | Colour only | House rule |
| Shapes for pictures (SHP-5) | Plain corners | Screens of an app need their corners |
| Cards on wide windows (CRD-7) | Lists with lines | House rule against rows of cards, and no proof for boxes (E 4.8) |
| Assisting colours in three families (COL-9) | Yellow, black and greys | The brand. Red and green only for errors and success |
| Side bar of 360 (LAY-3) | 264 | Inside the 220 to 360 of an expanded rail (NVR-2) |
| Label of at most three words (BTN-5) | "Download for Windows 11" | Windows 10 was not tested, so the 11 has to stand there |
| Lower grade in dark (TYP-18) | Same weight | Figtree has no grade axis [from memory], and text reads well |
| Red monospace heading on About | Stays | Part of the story the owner chose (GM-395) |

**Two parts that are switched off until the next versions of the apps** ("Then watch, listen and sort" and "On a PC, also without the window") were judged in a test build, `u-kept-*` and `u-without-*`. Both are in order. Only 08, 15 and 20 touch them.

## 11. Already right

- **Speed [measured on this PC]:** no layout shift on any of 32 page views (0.0000). Text pages weigh 62 to 86 KB, the start page 319 KB with the scene and about 500 KB with stills. The typeface is one file of 20 KB. The largest element shows after 0.1 to 0.3 s without a brake on the line. Google's limits are 2.5 s and 0.1.
- **Structure [measured]:** one h1 per page, no skipped heading level, one main, named navigation parts, no sideways scrolling at 320 px on all 16 pages looked at.
- **Colour:** grey text 5.9:1 and more, text on yellow 11.7:1, field lines 4.0:1 and more [calculated]. Dark theme with its own pictures, and the browser's bar takes the page colour in both.
- **Motion:** with "less motion" the story becomes still pictures and pages change at once. The scene rests after 4.4 seconds. Nothing moves on hovering.
- **Without a script** the questions, the steps, the switch and the guide menu work.
- **Docs:** side bar with groups, "/" jumps to the search, Enter opens the first hit, "Nothing found" leads to a form. "On this page" only where there is room.
- **Tables** keep their columns at 390, and wide ones scroll by themselves and with the keyboard.
- **Consent:** two equal answers, nothing loaded before, "Cookie choice" in the footer, and the page ends above the question.
- **Links** are underlined, and focus is visible everywhere, also on yellow.

## 12. Tickets in build order

Each can be merged alone. Every ticket that changes a rule changes `docs/design/README.md` and `docs/website.md` first.

| # | Title | Gaps | Size |
|---|---|---|---|
| 1 | Repairs: Close that stays, headings not under the bar, equal steps, security link | 01, 03, 05, 44 | S |
| 2 | The first picture is there from the start | 04 | M |
| 3 | Text no wider than 75 characters | 06 | S |
| 4 | Contrast themes and more contrast | 02, 16 | M |
| 5 | Colour roles: ground, chosen, on yellow, night | 07, 08, 09, 22 | M |
| 6 | One type scale in rem | 11, 12 | M |
| 7 | One family of buttons with corners, pressed state and hover only for a mouse | 10, 13, 14, 21, 24 | M |
| 8 | Widths 600, 840 and 1200, margins, and targets of 48 on touch | 19, 20 | M |
| 9 | Top bar that stays, focus ring, way past the story | 15, 23, 28 | M |
| 10 | Start page: switch, steps, and words that follow the choice | 31, 32, 33 | S |
| 11 | Start page: rows, questions, spaces, caption, first screen without motion | 29, 30, 34, 35, 38 | M |
| 12 | Link field with edge and error, buttons that name the action | 36, 37, 39 | S |
| 13 | Copy on the download page, and one block for commands | 40, 45 | S |
| 14 | Docs: search field, menu on tablets, Before and Next | 41, 42, 46 | M |
| 15 | "On this page" everywhere it helps | 43, 49 | S |
| 16 | Sites as a table, release notes with a list | 47, 48 | M |
| 17 | Notices in two kinds, consent question in the new form | 26, 27 | S |
| 18 | Footer in groups, page not found, connect | 25, 50, 51 | S |
| 19 | One table for motion, and a shorter page change | 17, 18 | S |

1 to 4 do not depend on the look and could go live at once. 5, 6 and 7 come before 8 to 18. 9 changes the height that 1 uses.

**Needs the owner's word:** round buttons or 8 px, the same for all three (21). The tone for the open page, the same as in the apps (09). The bar that stays above the story (23). The shorter line between pages (18). A script on the download page (40).

## 13. What I could not judge

- **Real devices.** Everything ran in Chromium on this PC. No iPhone, no Android phone, no Safari, no Firefox.
- **How smooth** the story and the page change are. The scene was drawn without a graphics card, so its speed says nothing.
- **Contrast themes** were imitated with `forced-colors`. The four themes of Windows were not opened.
- **A screen reader** was not used. Names and order were read in the code.
- **Real loading times** of visitors. My numbers come from a local copy with a slowed line, without Vercel.
- **The notice about a known problem** is not shown at the moment and was judged from the code.
- **Whether the first still and the first frame of the scene match** closely enough to change over without a jump (04).
