# Material 3 Expressive: rules to check an app against
Read on 28 December 2026. The site m3.material.io served its content version of 17 December 2026.

How to read this file
- Every rule has an ID, so a finding can name it (for example "BTN-4").
- The source of a section is under its heading. `m3/` stands for `https://m3.material.io/`.
- **[site]** read in the text of m3.material.io. This is the default where nothing is marked.
- **[code]** read in Google's androidx source, token files, branch `androidx-main`, generated from token version 41.1.19: `https://github.com/androidx/androidx/tree/androidx-main/compose/material3/material3/src/commonMain/kotlin/androidx/compose/material3/tokens`
- **[own]** my conclusion from two Google statements. Google does not say it in these words.
- Nothing in here comes from third-party pages or from memory.
- "Do" and "Don't" are Google's words for strong rules. "Caution" means allowed with care.
- dp = CSS px for the website and Electron at 100% zoom. sp / 16 = rem.
- Google's word "breakpoint" is the new name of "window size class".

Contents: 1 What Expressive changed, 2 Colour, 3 Typography, 4 Shape, 5 Motion, 6 Components,
7 Layout, 8 States and accessibility, 9 Content design, 10 Mouse and keyboard, 11 Gaps and conflicts

## 1. What Expressive changed
Sources: m3/blog/building-with-m3-expressive (list "last updated December 2026"), m3/blog/2026-wrapped,
m3/blog/whats-new-at-io26, the overview page of each component
- EXP-1 Expressive is an extension of M3. It is no new version, M3 is not deprecated, and there is no "M4".
- EXP-2 Compose Material 3 1.5.0 is stable and includes the Expressive APIs (Dec 2026).
- EXP-3 New components: button groups, FAB menu, loading indicator, scroll fields, split buttons, toolbars.
- EXP-4 Updated: app bars, chips, common buttons, extended FABs, FABs, icon buttons, lists, menus, navigation bar, navigation rail, progress indicators, search, sliders, text fields, time pickers.
- EXP-5 New styles: spring motion, 15 emphasized type styles, 35 shapes with morphing, three new corner steps, a wider use of colour, a spacing scale, a new layout scaffold (May 2026).
### No longer recommended, and what replaces it
| ID | Old | Use instead |
| --- | --- | --- |
| OLD-1 | Segmented button | Connected button group |
| OLD-2 | Navigation drawer | Expanded navigation rail (standard or modal) |
| OLD-3 | Baseline navigation bar (80dp) | Flexible navigation bar (64dp) |
| OLD-4 | Baseline navigation rail | Collapsed and expanded rail |
| OLD-5 | Bottom app bar | Docked toolbar (old one still supported) |
| OLD-6 | Medium and large app bar | Medium flexible and large flexible |
| OLD-7 | Small FAB | FAB (56dp), medium or large FAB |
| OLD-8 | Assist and suggestion chips | XS buttons, square, outlined or elevated |
| OLD-9 | Small button with 24dp side padding | 16dp side padding |
| OLD-10 | Easing and duration for components | Springs (easing stays for page transitions) |
| OLD-11 | Surfaces "+1 to +5" by elevation | Surface container roles |
| OLD-12 | Baseline list, baseline menu | Still available. Expressive list and vertical menu are recommended for new designs |

### When each update came
| Component | Date | What changed |
| --- | --- | --- |
| Buttons, icon buttons, nav bar, nav rail, sliders | May 2025 | Sizes, shapes, toggles, orientation |
| Menus | Nov 2025 | Vertical menus, gaps, standard and vibrant colours |
| Lists | Dec 2025 | Segmented style, selection shape, slots |
| Text fields | June 2026 | Fully round, no active indicator line, label inside for both variants |
| Chips | Aug 2026 | 12dp corners, fully round when selected |
| Time pickers, scroll fields | 2026 | Scroll variant, larger contrast, new AM/PM buttons |

### The seven tactics (what makes a screen "expressive")
- TAC-1 Mix shapes: round against square, to draw the eye to one element. Small shapes make essential actions look unimportant.
- TAC-2 Use contrast between primary, secondary and tertiary, and between surface tones. Without contrast elements blend together.
- TAC-3 Use emphasized type for headlines and key actions.
- TAC-4 Put related content into containers. The most important group gets space and the brightest surface.
- TAC-5 Use springs and shape morph for interactions.
- TAC-6 Change components with the window size.
- TAC-7 Hero moments combine several tactics. **One or two in the whole product**, no more.
- TAC-8 Do not use all tactics at once. "Don't overwhelm the user with too much visual information."
### Hierarchy of one screen
Source: m3/foundations/usability/overview
- USE-1 One primary task per page. Its action is the largest and most prominent element.
- USE-2 Use large buttons for the most frequent actions, in easy reach.
- USE-3 Secondary and tertiary goals (status, settings) are visibly quieter, but findable.
- USE-4 Empty space is used to focus attention.
- USE-5 Motion is used sparingly, for key moments.
## 2. Colour
Sources: m3/styles/color/roles, m3/styles/color/system/overview, m3/styles/color/system/how-the-system-works,
m3/foundations/designing/color-contrast, m3/styles/elevation/applying-elevation

### Roles
| Role | Use for |
| --- | --- |
| primary / on primary | Most prominent elements: main button, active states / text and icons on it |
| primary container / on primary container | Standout fill such as a FAB / content on it |
| secondary / on secondary | Less prominent fills, text, icons / content on it |
| secondary container / on secondary container | Quiet fills such as tonal buttons and selected nav items / content on it |
| tertiary, tertiary container and their "on" | Contrasting accent, small elements such as a badge |
| error, error container and their "on" | Errors only. Stays the same colour family under dynamic colour |
| surface | Page background |
| on surface / on surface variant | Normal text and icons / lower emphasis |
| surface container lowest, low, (default), high, highest | Containers: five steps of emphasis |
| surface dim, surface bright | Optional: darkest and brightest surface in both themes |
| inverse surface, inverse on surface, inverse primary | Snackbar: background, text, action |
| outline | Important boundaries, for example a target or a field. Needs 3:1 |
| outline variant | Dividers, card borders, decoration |
| fixed, fixed dim and their "on" | Optional: same tone in light and dark |
| scrim | Behind modals, at **32%** opacity |

### Rules
- COL-1 No raw colour values in components. Every colour is a role (token).
- COL-2 Only intended pairs: X with "on X". Don't: primary with primary container, or on surface on a secondary container.
- COL-3 "Container" roles are fills. Never use them for text or icons.
- COL-4 Page is `surface`, navigation area is `surface container`, the same on every window size.
- COL-5 Overlapping areas have different surface roles. For search on a surface the steps must be more than one apart.
- COL-6 Dividers use outline variant, never outline. Cards with a border also use outline variant.
- COL-7 Outline variant must not be the only thing that marks a target, unless its text or icon has 4.5:1.
- COL-8 Do not use fixed roles where contrast matters.
- COL-9 Primary for what matters most, secondary for "no immediate attention", tertiary for small accents.
- COL-10 Hyperlinks on a surface use primary (or tertiary) and are **underlined**.
- COL-11 Light and dark come from the same roles. A role is never replaced by hand for dark. [own]
- COL-12 Text and icons on containers are colourful since Aug 2024: the "on container" roles are tinted, not black.
- COL-13 Snackbar is inverse: dark on a light theme, light on a dark theme.
### Contrast
| ID | What | Minimum |
| --- | --- | --- |
| CON-1 | Small text on its background | 4.5:1 |
| CON-2 | Large text (14pt bold or 18pt regular and up), graphics, icons | 3:1 |
| CON-3 | Buttons in a cluster: container against page | 3:1 |
| CON-4 | A FAB that stands alone | No minimum against the page, but it must stand out |
| CON-5 | Active and inactive nav icons against the bar or rail | 3:1 |
| CON-6 | Disabled elements | No requirement |
| CON-7 | User contrast setting "medium" / "high" | 3:1 / 7:1 |

- CON-8 The scheme supports three levels: standard, medium, high, each in light and dark. An app that builds custom components with roles gets this for free.
### Dynamic colour
- DYN-1 One source colour makes five key colours (primary, secondary, tertiary, neutral, neutral variant), each a tonal palette from 0 to 100. The source is the wallpaper, in-app content (a cover image) or a hand-picked colour.
- DYN-2 A static scheme is allowed. The baseline scheme never changes with the wallpaper.
- DYN-3 Content-based colour is meant for things like album covers and list items with an image.
- DYN-4 Semantic colours can stay static.
- DYN-5 Light theme surface is tone 98.
### Elevation
- ELV-1 Six levels, 0 to 5. At rest an element is on 0 to 3. Levels 4 and 5 are only for hover and drag.
- ELV-2 Separation comes from tone first. Shadows are the exception: busy background, or a lifted element.
- ELV-3 "Less is more": few shadow levels in one UI.
- ELV-4 The navigation bar has no shadow. Floating toolbars have one by default.
## 3. Typography
Sources: m3/styles/typography/type-scale-tokens, m3/styles/typography/applying-type,
m3/styles/typography/editorial-treatments. Values: TypeScaleTokens.kt [code]

| Style | Size / line height (sp) | Tracking (sp) | Weight | Emphasized weight |
| --- | --- | --- | --- | --- |
| Display large | 57 / 64 | -0.25 | 400 | 500 |
| Display medium | 45 / 52 | 0 | 400 | 500 |
| Display small | 36 / 44 | 0 | 400 | 500 |
| Headline large | 32 / 40 | 0 | 400 | 500 |
| Headline medium | 28 / 36 | 0 | 400 | 500 |
| Headline small | 24 / 32 | 0 | 400 | 500 |
| Title large | 22 / 28 | 0 | 400 | 500 |
| Title medium | 16 / 24 | 0.15 | 500 | 700 |
| Title small | 14 / 20 | 0.1 | 500 | 700 |
| Body large | 16 / 24 | 0.5 | 400 | 500 |
| Body medium | 14 / 20 | 0.25 | 400 | 500 |
| Body small | 12 / 16 | 0.4 | 400 | 500 |
| Label large | 14 / 20 | 0.1 | 500 | 700 |
| Label medium | 12 / 16 | 0.5 | 500 | 700 |
| Label small | 11 / 16 | 0.5 | 500 | 700 |

- TYP-1 Smallest text is 11sp. No size outside the scale unless the scale was changed on purpose.
- TYP-2 Display: short important text or numbers, best on large windows.
- TYP-3 Headline: short, high emphasis, on small windows and for main regions.
- TYP-4 Title: medium emphasis, dividing secondary parts. App bar title, category header.
- TYP-5 Body: longer text. Never a decorative font.
- TYP-6 Label: text inside components, captions, timecodes, nav labels. Buttons use label large.
- TYP-7 Emphasized styles are for selection, main actions, headlines, unread items. Good places: badges, primary buttons, extended FAB, selected list items, selected menu items. Components do **not** use them by themselves.
- TYP-8 Baseline and emphasized are used together on one screen. All text heavy means no emphasis. [own]
- TYP-9 No product needs all 15 styles. Five sizes is Google's example of a reduced set.
- TYP-10 Two typeface roles: "brand" for display and headline, "plain" for body and label. Roboto is the default for both, and replacing it is encouraged.
- TYP-11 Line height: about 1.2 times the size for title, headline and display, about 1.5 times for body and label.
- TYP-12 Numbers that change (percent, speed, time left) use tabular figures, so nothing jumps.
- TYP-13 Line length: 40 to 60 characters. Up to 120 on large windows, then with a larger line height.
- TYP-14 Text can grow to 200%. Text and line height scale, padding and gaps stay the same. Containers grow, nothing is clipped.
- TYP-15 On the web, font sizes in rem.
- TYP-16 Editorial treatments (very large type, extreme width or weight) are only for standalone moments, never for labels or plain information, and one style per layout.
- TYP-17 Line height adapts to the script: about 7% taller for Hindi, Arabic, Chinese and most others, 30% for Telugu and Burmese, 100% for Nastaliq (Urdu).
- TYP-18 In dark theme the same weight looks heavier. A lower grade can correct it.
## 4. Shape
Sources: m3/styles/shape/corner-radius-scale, m3/styles/shape/overview-principles, m3/styles/shape/shape-morph

| Step | dp | Step | dp |
| --- | --- | --- | --- |
| None | 0 | Large increased (new) | 20 |
| Extra small | 4 | Extra large | 28 |
| Small | 8 | Extra large increased (new) | 32 |
| Medium | 12 | Extra extra large (new) | 48 |
| Large | 16 | Full | fully round |

- SHP-1 Only these ten steps. Any other radius is a finding, except nested corners by SHP-2.
- SHP-2 Nested corners: **outer radius minus padding = inner radius** (48 - 14 = 34). Don't use the same radius for both.
- SHP-3 Groups of close items (menus, split buttons, lists) have small inner corners and large outer corners.
- SHP-4 Large or full corners are a caution on dense containers such as cards with much text.
- SHP-5 The 35 library shapes are for images, avatars and decoration. Never for containers full of text. Use them sparingly.
- SHP-6 A shape has no fixed meaning. The wave is not a symbol of "progress".
- SHP-7 Morph has a reason: pressed, selected, in progress, environment change.
- SHP-8 Mixing square and round on purpose creates tension. All shapes the same is a missed chance, random mixing is clutter.
- SHP-9 Bars that span the window (app bar, docked toolbar on phones) have straight corners. Rounding suggests they expand.
### Corner per component [code unless marked]
| Component | Corner |
| --- | --- |
| Button, icon button, round | Full |
| Button, square: XS, S / M / L, XL | 12 / 16 / 28 [site] |
| Button pressed: XS, S / M / L, XL | 8 / 12 / 16 [site] |
| FAB 56 / medium 80 / large 96 | 16 / 20 / 28 |
| Extended FAB small / medium / large | 16 / 20 / 28 |
| FAB menu items and close button | Full |
| Card | 12 |
| Dialog | 28 |
| Bottom sheet | 28 on top |
| Modal expanded rail | 16 |
| List item, segmented | 4 inside, 16 outside. Selected: 16 all round [site] |
| Filter and input chip, expressive | 12, selected: full. People chip: always full [site] |
| Text field, expressive | Full [site] |
| Search bar | Full, also when focused [site] |
| Search results under a docked bar | 12 |
| Vertical menu | 16 outside, 8 per group. The active submenu becomes rounder, the others less round |
| Floating toolbar | Full |
| Docked toolbar, app bar, nav bar, nav rail | 0 |
| Snackbar, plain tooltip | 4 |
| Rich tooltip | 12 |
| Badge, switch, slider track, progress | Full |
| Checkbox | 2 |

## 5. Motion
Sources: m3/styles/motion/overview/how-it-works, m3/styles/motion/overview/specs,
m3/styles/motion/transitions/transition-patterns, m3/styles/motion/transitions/applying-transitions

### Springs
Damping and stiffness from ExpressiveMotionTokens.kt and StandardMotionTokens.kt [code]. The curve is Google's
replacement for the web [site].

| Spring | Damping / stiffness | Web curve | Web time |
| --- | --- | --- | --- |
| Expressive fast spatial | 0.6 / 800 | 0.42, 1.67, 0.21, 0.90 | 350ms |
| Expressive default spatial | 0.8 / 380 | 0.38, 1.21, 0.22, 1.00 | 500ms |
| Expressive slow spatial | 0.8 / 200 | 0.39, 1.29, 0.35, 0.98 | 650ms |
| Standard fast spatial | 0.9 / 1400 | 0.27, 1.06, 0.18, 1.00 | 350ms |
| Standard default spatial | 0.9 / 700 | 0.27, 1.06, 0.18, 1.00 | 500ms |
| Standard slow spatial | 0.9 / 300 | 0.27, 1.06, 0.18, 1.00 | 750ms |
| Fast effects (both schemes) | 1.0 / 3800 | 0.31, 0.94, 0.34, 1.00 | 150ms |
| Default effects (both) | 1.0 / 1600 | 0.34, 0.80, 0.34, 1.00 | 200ms |
| Slow effects (both) | 1.0 / 800 | 0.34, 0.88, 0.34, 1.00 | 300ms |

- MOT-1 **Spatial** springs move things: position, size, rotation, corners. They may overshoot.
- MOT-2 **Effects** springs change colour and opacity. They must **never** overshoot.
- MOT-3 Fast: small components (switch, button). Default: things that cover part of the screen (sheet, expanded rail). Slow: full screen.
- MOT-4 One scheme for the whole product. "Expressive" is recommended for most products, "standard" for utilitarian ones. Another scheme for single moments is allowed.
- MOT-5 The split button's arrow uses the standard scheme, also in an expressive app.
- MOT-6 On the web: real springs where possible, especially if a gesture can interrupt. Otherwise the curves above.
- MOT-7 No hand-written durations and curves for component motion. [own]
- MOT-8 An animation can be interrupted and goes on from where it is. That is why Google uses springs.
### Transitions between pages
Google says that transitions still use the older easing and duration system and will move to springs later.

| Pattern | Use for | How it looks |
| --- | --- | --- |
| Container transform | Hero moments: card or list item to detail, FAB to screen, search box | The container itself grows |
| Forward and backward | Inbox to message, list to settings page | Short slide with a fade (Android default) |
| Lateral | Tabs, carousel, gallery | Full slide, **no fade** |
| Top level | Nav bar, nav rail | Old fades out quickly, then new fades in. **No slide** |
| Enter and exit | Dialog, menu, snackbar, sheet, tooltip | Expands along x or y, away from the nearest edge |
| Skeleton loader | Content that is still loading | Soft pulse from top left to bottom right, then a quick fade in |

- TRA-1 Nav bar and rail: no sideways slide between destinations. It would suggest swiping.
- TRA-2 No jump cuts between pages. Exception: menus in dense desktop apps may open instantly.
- TRA-3 Common page transitions have a simple style. **No bouncy springs there.**
- TRA-4 Container transform only for special moments and shallow hierarchies, not for every list item in a deep app.
- TRA-5 Fade the old content out completely before the new one fades in. No half-transparent overlap.
- TRA-6 One direction per transition. Not many parts flying separately.
- TRA-7 Do not fade a bottom sheet in or out. It slides.
- TRA-8 On Android no uniform scaling for components that enter. They expand along one axis.
- TRA-9 A menu near the top opens downwards, a snackbar at the bottom opens upwards.
- TRA-10 Content does not pop in and shift the layout. Reserve the room or use a skeleton.
- TRA-11 Forward and backward use the platform's default.
### Predictive back (Android)
Source: m3/foundations/interaction/gestures and the component pages
- BCK-1 Works on: bottom sheet, navigation bar, modal expanded navigation rail, search, side sheet.
- BCK-2 During the swipe the surface pulls away from the edges, and the previous screen shows behind it. Letting go commits, swiping back cancels.
### Reduced motion
- RED-1 With the system setting on: gentle fades instead of slides and scaling.
- RED-2 Parallax and shape morph are off.
## 6. Components
For exact sizes [code], the matching token file is named after the component.

### Buttons
Sources: m3/components/buttons/guidelines, m3/components/buttons/specs. Sizes [code]

| Size | Height | Side padding | Icon | Icon gap | Text style | Outline |
| --- | --- | --- | --- | --- | --- | --- |
| XS | 32 | 12 | 20 | 4 | Label large | 1 |
| S (default) | 40 | 16 | 20 | 8 | Label large | 1 |
| M | 56 | 24 | 24 | 8 | Title medium | 1 |
| L | 96 | 48 | 32 | 12 | Headline small | 2 |
| XL | 136 | 64 | 40 | 16 | Headline large | 3 |

| Style | Normal: fill / text | Toggle off | Toggle on |
| --- | --- | --- | --- |
| Elevated | surface container low / primary | same | primary / on primary |
| Filled | primary / on primary | surface container / on surface variant | primary / on primary |
| Tonal | secondary container / on secondary container | same | secondary / on secondary |
| Outlined | outline variant line / on surface variant | same | inverse surface / inverse on surface |
| Text | none / primary | no toggle | no toggle |

- BTN-1 One filled button per page, for the final important action (Save, Join now, Confirm).
- BTN-2 Emphasis falls: filled, tonal, outlined, text. Elevated only on a busy background.
- BTN-3 Two shapes, round (default) and square. Both morph to the **same** pressed corner.
- BTN-4 A toggle button changes shape when it is on: round to square, or square to round. It also changes its icon from outlined to filled, and its colour.
- BTN-5 Label: 1 to 3 words, sentence case, one line, never truncated, never wrapped.
- BTN-6 Width follows the label. Never narrower than the label. No long flat buttons on wide windows: cap the width.
- BTN-7 At most one icon, before the label. Icon and label stay together in the middle.
- BTN-8 Labels of a toggle have a similar length in both states.
- BTN-9 Don't fill the screen with buttons. Low-priority actions go into an overflow menu or icon buttons.
- BTN-10 Outlined and text buttons not on photos or video. Outlined buttons look like chips: caution beside chips.
- BTN-11 Text buttons are never underlined.
- BTN-12 XS and S buttons have a target of at least 48x48dp.
- BTN-13 Order of elements is the same on small and large windows.
### Icon buttons
Source: m3/components/icon-buttons/guidelines. Widths computed from the paddings [code]

| Size | Height | Icon | Width narrow / default / wide |
| --- | --- | --- | --- |
| XS | 32 | 20 | 28 / 32 / 40 |
| S (default) | 40 | 24 | 32 / 40 / 52 |
| M | 56 | 24 | 48 / 56 / 72 |
| L | 96 | 32 | 64 / 96 / 128 |
| XL | 136 | 40 | 104 / 136 / 184 |

- ICB-1 Four colour styles, by emphasis: filled, tonal, outlined, standard.
- ICB-2 Normal icon buttons use **filled** icons. Toggles: outlined when off, filled when on. No filled version: semibold, else bold.
- ICB-3 Tooltip on hover, and it names the **action**, not the picture.
- ICB-4 Only for common, easily understood actions, and only a few at once.
- ICB-5 Equal importance means equal size. The main action differs in size, width or colour.
- ICB-6 No toggle for something without an on state, for example the overflow menu.
### Button groups
Source: m3/components/button-groups/guidelines
- GRP-1 Standard group: pressing one button widens it and squeezes its neighbours (15% [code]). Gap 12dp for size S [code].
- GRP-2 Connected group: gap 2dp, inner corners 8dp, pressed 4dp, selected fully round (size S) [code]. Neighbours do not move.
- GRP-3 Connected group is for choosing (single or multi), switching a view, sorting. Never for plain actions without a selection.
- GRP-4 Connected group spans the width of its area, with a maximum width on large windows.
- GRP-5 All buttons of a group have the same size and shape. Mixed sizes only for hero moments.
- GRP-6 Don't mix colour styles in a connected group.
- GRP-7 A group never wraps to a second line. On small windows, the last buttons go to an overflow menu.
- GRP-8 The selected button changes shape.
### Split button
Source: m3/components/split-button/guidelines
- SPL-1 A main action plus a menu of related actions. Five sizes like buttons, gap 2dp [code].
- SPL-2 Leading part: 1 or 2 words with an icon. Trailing part: always the expand arrow, never another icon.
- SPL-3 The arrow turns 180 degrees when open, and the trailing part becomes fully round.
- SPL-4 The menu sits 4dp away and aligns with the trailing part, else with one side of the button.
### FAB, extended FAB
Sources: m3/components/floating-action-button/guidelines, m3/components/extended-fab/guidelines
- FAB-1 Sizes 56, 80 (medium, recommended in most cases), 96 (large). Icons 24, 28, 36 [code].
- FAB-2 One per screen at most, for the most important **constructive** action (create, share, start). Never for deleting, archiving or errors.
- FAB-3 Not every screen needs one. If its action is unavailable, it is not shown (never disabled).
- FAB-4 No badge on it, not inside a card, nothing covers it. Filled icon.
- FAB-5 Phones and medium: bottom, trailing side. Expanded and larger: top left, in the rail (elevation 0 there).
- FAB-6 On page change it disappears and returns. It does not move with the content or stay during a tab change.
- FAB-7 It stays in place on scroll. An extended FAB may shrink to a FAB on scrolling down.
- FAB-8 Extended FAB: heights 56, 80, 96, label 1 or 2 words, icon optional, never an icon alone. Never beside a floating toolbar.
### FAB menu
Source: m3/components/fab-menu/guidelines
- FBM-1 Opens only from a FAB, at the same place, for 2 to 6 closely related actions.
- FBM-2 The FAB becomes the round close button. Items grow from its top trailing corner.
- FBM-3 Every item has label and icon, fully round, as wide as its content, 56dp high, 4dp apart [code].
- FBM-4 Same colour family as the FAB.
- FBM-5 Not together with a toolbar or a navigation rail.
- FBM-6 Margin to the edge: 16dp, on large windows 24dp. On the web a normal menu is used instead.
### Toolbars
Source: m3/components/toolbars/guidelines
- TLB-1 Docked: full width, bottom, 64dp high [code], straight corners, for actions that are the same on several pages.
- TLB-2 Floating: fully round, 64dp high [code], at least 16dp from the edge (vertical: 24dp), for actions of this page.
- TLB-3 Never a toolbar and a navigation bar at the same time. Nav bar on main pages, toolbar on the pages below.
- TLB-4 Two colours: standard, or vibrant for a special mode such as editing or selecting.
- TLB-5 Only one action is emphasized. Not a filled button and a FAB together.
- TLB-6 No square icon buttons in a floating toolbar.
- TLB-7 Too many actions: overflow menu in the last slot. Never wider than its content.
- TLB-8 Vertical toolbar: not on phones, on the side opposite the rail, no wide buttons.
- TLB-9 On scroll it hides, or collapses into one action. Not both.
- TLB-10 One toolbar on small windows.
- TLB-11 On web and large windows a docked toolbar may be rounded and placed elsewhere.
### App bars
Source: m3/components/app-bars/guidelines. Heights [code]

| Variant | Height (with subtitle) | Title style | Subtitle style |
| --- | --- | --- | --- |
| Search app bar | 64, field 56 | Body large | none |
| Small | 64 | Title large | Label medium |
| Medium flexible | 112 (136) | Headline medium | Label large |
| Large flexible | 120 (152) | Display small | Title medium |

- APB-1 One action, two if necessary. More belong in a toolbar. Avoid an overflow menu here.
- APB-2 At most one filled or tonal button in it.
- APB-3 Leading: back arrow, or menu icon that opens the modal rail.
- APB-4 Title never truncated. Long titles use a flexible bar with at most two lines. A small bar never wraps.
- APB-5 Straight corners, full width, never lower than the default height.
- APB-6 Same colour as the page at the top. On scroll it fills with a contrasting colour, or stays transparent while its buttons get filled containers.
- APB-7 Flexible bars shrink to a small bar on scroll and grow again only at the top of the page.
- APB-8 Search app bar: for home pages where search is the main thing. Text contains the word "Search". Up to 2 trailing icons plus avatar on phones, up to 4 on large windows. A logo may lead, but must not open a menu.
- APB-9 The search field fills the space up to 312dp, then grows only by half of the extra space.
### Search
Source: m3/components/search/guidelines, m3/components/search/overview
- SEA-1 "Contained" style is recommended: the field keeps its shape and fill when focused and grows wider. Side margin 24dp at rest, 12dp focused. Bar height 56dp [code].
- SEA-2 Colour surface container high. Not on a surface container background.
- SEA-3 Focused search: full screen on compact windows, docked list below the bar on larger ones.
- SEA-4 Show suggestions before typing (history), with category labels. Groups are separated by a gap.
- SEA-5 At most two trailing icons. A clear button appears with text. Back arrow leaves the search.
- SEA-6 Hint text is short and says what is searched ("Search your messages").
- SEA-7 After a search the query stays visible, but without focus.
- SEA-8 The field stays close to the content it searches, inside its pane.
### Navigation bar
Source: m3/components/navigation-bar/guidelines, m3/components/navigation-bar/overview
- NVB-1 3 to 5 destinations. Fewer: tabs. More: modal expanded rail or tabs.
- NVB-2 Only on compact and medium windows, never on desktop.
- NVB-3 64dp high, indicator 56x32dp and fully round, icon 24dp, no shadow [code].
- NVB-4 Every item has icon **and** label, 1 or 2 words, never wrapped, truncated or shrunk.
- NVB-5 Active: filled icon, indicator, label in `secondary`. Inactive: outlined icon.
- NVB-6 Medium windows: icon and label side by side, items centred, indicator 40dp high [code].
- NVB-7 Tapping the active item scrolls to the top.
- NVB-8 No swiping between destinations.
- NVB-9 May hide on scroll, but not while a screen reader is on. Never permanently covered.
- NVB-10 For top-level pages only, not for single tasks. Does not scroll, and its items never change place.
### Navigation rail
Source: m3/components/navigation-rail/guidelines, m3/components/navigation-rail/overview
- NVR-1 Medium windows and up. 3 to 7 destinations. Never together with a navigation bar.
- NVR-2 Collapsed: 96dp wide (narrow 80dp), label under the icon. Expanded: 220 to 360dp, label beside it [code].
- NVR-3 The expanded rail replaces the drawer. It opens with a menu icon, which then changes to show "collapse".
- NVR-4 Expanded: standard beside the content, or modal above it with a scrim. On phones only modal.
- NVR-5 The collapsed rail is never hidden. An expanded one may hide completely.
- NVR-6 Always on the leading edge, outside all panes, at the same place on every page.
- NVR-7 Menu icon and FAB on top. Items at the top or centred as a group (tablets: centred). FAB never below the items.
- NVR-8 Labels short, never truncated or shrunk. A second line is allowed if necessary.
- NVR-9 Active: filled icon, indicator, label in `secondary`. Exactly one active item.
- NVR-10 The target spans the full width, also if the indicator only hugs the text.
- NVR-11 A logo may stand on top, but must not look like a button or open the menu.
- NVR-12 Badge: on the icon when collapsed, beside the label when expanded.
- NVR-13 Stays fixed when the content scrolls.
### Tabs
Source: m3/components/tabs/guidelines
- TAB-1 Related content of the same level. Never for steps in an order.
- TAB-2 Primary tabs under the app bar. Secondary tabs only below primary ones.
- TAB-3 At most 4 fixed tabs on phones. More: scrollable, first tab 52dp from the edge.
- TAB-4 Icons on all tabs or on none. Labels short, not truncated.
- TAB-5 Active: underline (3dp [code]) and colour, on text and icon. Height 48dp, with icon 64dp [code].
- TAB-6 Swiping in the content changes the tab. So no other sideways swiping in there.
- TAB-7 Tabs and app bar move as one on scroll.
### Chips
Source: m3/components/chips/guidelines, m3/components/chips/overview
- CHP-1 Only filter and input chips in Expressive. A chip with a single action is an XS button.
- CHP-2 Corner 12dp, selected fully round. Height 32dp, icon 18dp [code], border outline variant.
- CHP-3 8dp apart, target 48x48dp. A chip with two actions is at least 88dp wide.
- CHP-4 Label at most 20 characters, nouns, no "Exclude ...".
- CHP-5 Always a set, never a single filter chip. All sets on a page are either single or multi select.
- CHP-6 Selection has a second sign besides colour, for example a check mark.
- CHP-7 Input chips always have an x that removes them.
- CHP-8 A chip with a menu: the whole chip opens it on small windows.
- CHP-9 No shadow, except on top of images.
### Cards
Source: m3/components/cards/guidelines
- CRD-1 One topic per card. Don't put things into cards if spacing, a headline or a divider would do.
- CRD-2 Elevated, filled, outlined: a matter of style only. One resting elevation in a collection.
- CRD-3 No scrolling inside a card on phones. It expands instead. On desktop scrolling is allowed.
- CRD-4 One swipe action per card. Nothing swipeable inside.
- CRD-5 Text on an image only with a scrim or a shape behind it.
- CRD-6 Overflow menu in the upper or lower right corner. Filter and sort stand outside the collection.
- CRD-7 Compact windows: consider a list. Large windows: several columns.
### Lists
Source: m3/components/lists/guidelines, m3/components/lists/specs, m3/components/lists/accessibility
- LST-1 Expressive list: standard or **segmented** (each item is a filled piece, with gaps).
- LST-2 Segmented corners: 4dp inside, 16dp outside. Hover 12dp, pressed and focused 16dp [code], selected 16dp all round.
- LST-3 Contained lists use gaps. Dividers only for uncontained or complex lists.
- LST-4 Selected: whole item in primary container / on primary container, plus a second sign (check, icon).
- LST-5 Picture leading, text in the middle, action trailing. The same place in every item. No picture in the centre.
- LST-6 Supporting text 1 to 3 lines, label short.
- LST-7 A trailing **icon** is a status and does nothing. An action is an icon **button**. At most 2 or 3 of them.
- LST-8 Checkbox for several, radio for one, switch for settings. Only one kind of selection per item.
- LST-9 Single- and multi-select items have no other actions inside.
- LST-10 Persons in round or expressive shapes. Products and videos in square or rectangular pictures.
- LST-11 Swipe reveals actions, and a full swipe runs the last one. There is always another way, for example a more icon.
- LST-12 Compact: edge to edge. From expanded: list and detail side by side, or cards.
- LST-13 Baseline heights: 56, 72, 88dp. From 88dp or three lines, content aligns to the top, else to the middle.
- LST-14 A list item with a cover picture may take its colour from the picture.
### Bottom sheets
Source: m3/components/bottom-sheets/guidelines, m3/foundations/desktop/components
- SHT-1 Modal sheet: phone apps only, as an alternative to a long menu or a simple dialog. Scrim behind.
- SHT-2 Opens to at most 50% of the height. More content: pull up, then scroll.
- SHT-3 Closes by scrim, swipe down, back, choosing an action, and a close button when full screen.
- SHT-4 Drag handle (32x4dp [code]) also works with a **tap**: next height or close. No handle: another single-tap way.
- SHT-5 Full width on phones, a maximum width on larger windows.
- SHT-6 On desktop use a side sheet, context menu or dialog. If a sheet stays, it is detached from the lower edge.
### Dialogs
Source: m3/components/dialogs/guidelines
- DLG-1 Only for what must interrupt. Low priority: snackbar.
- DLG-2 At most two buttons. Confirm at the trailing edge, dismiss to its left. Stacked: confirm on top.
- DLG-3 Text buttons in the dialog. No "Learn more" as a third button.
- DLG-4 Title: short statement or question. No apology, no "Warning!", no "Are you sure?".
- DLG-5 One button only if it is an acknowledgement.
- DLG-6 In a basic dialog confirm is disabled until a choice is made. Dismiss is never disabled.
- DLG-7 Full-screen dialog: compact windows only, for several steps or typing. Close is an X, the action is a clear verb (Send, Create), not "Done" or "OK", and is not disabled. Unsaved changes: ask before discarding.
- DLG-8 All field errors at once, inline at the field.
- DLG-9 Title and buttons stay in place while the content scrolls.
- DLG-10 Corner 28dp, scrim 32%. Custom placement keeps 56dp to the window edge.
### Menus
Source: m3/components/menus/guidelines, m3/components/menus/overview
- MNU-1 Colours: standard (surface) or vibrant (tertiary, used sparingly).
- MNU-2 Groups are separated by a **gap**, at most one or two per menu. Scrolling menus and the web use dividers.
- MNU-3 An unavailable item is shown disabled, not removed.
- MNU-4 An item does one thing. No switches or buttons inside.
- MNU-5 On small windows consider a bottom sheet. On large ones a menu with submenus.
- MNU-6 The button that opened it stays pressed.
- MNU-7 Multi-select menus stay open until dismissed.
- MNU-8 Items 44dp high, group padding 4dp [code]. Targets 48dp.
- MNU-9 Never cut off by the window: it moves to another side.
- MNU-10 Right click or long press opens a context menu.
- MNU-11 Scrolling menus show their scroll bar all the time.
### Sliders
Source: m3/components/sliders/guidelines
- SLD-1 Track XS 16, S 24, M 40, L 56, XL 96dp. XL only if the slider is the page.
- SLD-2 Handle is a bar, 4x44dp. Pressed 2dp wide. 6dp gap to the track [code].
- SLD-3 Takes effect at once, while moving.
- SLD-4 The value shows while dragging, unless it already stands elsewhere.
- SLD-5 A stop dot (4dp) at the end of the track if its contrast is below 3:1.
- SLD-6 Icon inside the track only from M on, only on a standard slider. It moves to the other side when space runs out.
- SLD-7 Range sliders never vertical.
- SLD-8 Keyboard: arrows one step, space plus arrows a larger step.
### Switch, checkbox, radio button
Sources: m3/components/switch/guidelines, m3/components/checkbox/guidelines, m3/components/radio-button/guidelines
- SEL-1 Switch: one setting on or off, works at once, no Save button. Never for two opposing options (use a connected group).
- SEL-2 Switch: track 52x32dp, handle 16 off, 24 on, 28 pressed [code]. Icon only a check or an x.
- SEL-3 Switch label says what happens when it is on. No text inside the switch.
- SEL-4 Checkbox: several related options. With a parent box, which has an "in between" state.
- SEL-5 Radio: exactly one of up to 5 options, stacked vertically, one is always preselected. More: menu.
- SEL-6 The label belongs to the target: tapping it selects.
- SEL-7 Box 18dp, radio 20dp, state layer 40dp [code].
### Text fields
Source: m3/components/text-fields/guidelines, m3/components/text-fields/overview
- TXF-1 Expressive: **fully round**, no line at the bottom, fill surface container, label in on surface variant.
- TXF-2 Filled is the default. Outlined only if filled has too little contrast. Never both on one page.
- TXF-3 A label is always visible. A placeholder alone is not a label. It moves up when focused or filled.
- TXF-4 Error text **replaces** the supporting text and says how to fix it. With an error icon.
- TXF-5 At least 20dp between fields.
- TXF-6 A clear button is part of the field.
- TXF-7 Full width only on compact windows.
- TXF-8 Required fields are marked, with text or an explained asterisk.
- TXF-9 Connected fields: at most three, one-line errors.
### Progress and loading
Sources: m3/components/progress-indicators/guidelines, m3/components/loading-indicator/guidelines

| Wait | Show |
| --- | --- |
| Under 200ms | Nothing |
| 200ms to 5s | Loading indicator (morphing shape) |
| Over 5s | Progress indicator |

- PRG-1 As soon as progress is known, indeterminate becomes determinate. A loading indicator never turns into a progress bar.
- PRG-2 The same process looks the same everywhere (always linear or always circular).
- PRG-3 One indicator for a group, not one per item, unless the items were started separately.
- PRG-4 Linear: at the edge of a container or in it, full width of its element, 4dp padding at the ends, at least 40dp long.
- PRG-5 Linear determinate: 4dp stop dot at the end, needed if the track has under 3:1 contrast.
- PRG-6 Track 4dp thick, 4dp gap between active part and track [code]. At the start the active part is a dot.
- PRG-7 Wave is optional, for longer waits and an expressive tone. Not at small sizes. Linear: amplitude 3dp, wavelength 40dp. Circular: 1.6dp and 15dp [code].
- PRG-8 Circular and loading indicator: 24 to 240dp. Loading default 48dp, active shape 38dp [code], seven shapes in turn.
- PRG-9 In a button: colour of the label, no track, flat shape in small buttons.
- PRG-10 Loading indicator over content has a round container. Pull to refresh uses the contained one and stays until the new content is there.
- PRG-11 Very long waits: the user can leave the page.
### Snackbar
Source: m3/components/snackbar/guidelines
- SNK-1 One at a time, at the bottom, in front of content, never over the navigation or the FAB. It stands **above** the FAB.
- SNK-2 One line if possible, two at most on phones. 48dp high, about 64dp with two lines.
- SNK-3 One action at most, a text button in another colour than the text. "Undo" is the model case. No icons, no links.
- SNK-4 Without action: gone after 4 to 10 seconds. **With action: stays until used or dismissed.**
- SNK-5 On the web an automatic snackbar needs the same message at the place of the action (Save becomes Saved).
- SNK-6 Never the only way to a function.
- SNK-7 Wide windows: left or centred, always the same place, not touching an edge.
- SNK-8 The FAB does not move together with it.
### Badges
Source: m3/components/badges/guidelines
- BDG-1 Small dot 6dp, large 16dp high [code]. Text at most 4 characters, "+" included.
- BDG-2 On the upper trailing corner of the icon. The badge goes away once the destination was opened.
- BDG-3 Default error colour, or at least 3:1.
### Tooltips
Source: m3/components/tooltips/guidelines
- TTP-1 Every icon-only button has a plain tooltip. Elements with a visible label have none.
- TTP-2 One line, 4dp from the button (8dp from plain text), above by default, below for app bars.
- TTP-3 One at a time. Gone 1.5s after leaving.
- TTP-4 On touch: long press.
- TTP-5 Rich tooltip for explanations, with title and up to two buttons. Nothing critical in a tooltip.
### Date and time
Sources: m3/components/time-pickers/guidelines, m3/components/date-pickers/guidelines
- DAT-1 Three time pickers: scroll (new, inline), dial (dialogs only), typing. The first two can switch to typing.
- DAT-2 Inline is preferred, so that the content around stays visible.
- DAT-3 Follows the 24-hour setting of the system.
- DAT-4 A few fixed times: button group or menu instead of a picker.
- DAT-5 Date: dialog on phones, drop-down at the field on larger windows. Far dates (birthday): typing, no calendar.
- DAT-6 Scroll fields: 1 or 2, 3, or 4 digits. Finite or endless.
## 7. Layout
Sources: m3/foundations/layout/breakpoints/overview and its pages, m3/foundations/layout/scaffold/panes,
m3/foundations/layout/canonical-examples/overview, m3/styles/spacing/tokens, m3/foundations/layout/grids-spacing/density,
m3/foundations/desktop/layout

| Window | Width dp | Side margin | Panes | Navigation |
| --- | --- | --- | --- | --- |
| Compact | under 600 | 16 | 1 | Nav bar, or modal expanded rail |
| Medium | 600 to 839 | 24 | 1, or 2 for light content | Nav bar or collapsed rail |
| Expanded | 840 to 1199 | 24 | 2, or 1 for dense content | Rail |
| Large | 1200 to 1599 | 24 | 2, or 1 for dense content | Rail |
| Extra large | from 1600 | 24 | 2, up to 3 | Rail, expanded by default |

- LAY-1 These widths, measured on the **window**, not on the device. The layout changes live when it is resized.
- LAY-2 24dp between panes.
- LAY-3 Fixed pane: 360dp on expanded, 412dp from large on. At least one pane is flexible. Side sheet at most 400dp.
- LAY-4 Two panes on medium: 50% each.
- LAY-5 Never more than three panes.
- LAY-6 Single pane on desktop: content has a **maximum width and is centred**. No stretched phone screen.
- LAY-7 For each larger size ask: what is revealed, divided, resized, moved, swapped?
- LAY-8 Swaps: nav bar to rail, full-screen dialog to dialog, bottom sheet to menu or side sheet, list to cards. Never swap things with a different function.
- LAY-9 Buttons and text fields keep their normal width on large windows.
- LAY-10 Three model layouts: feed, list-detail, supporting pane (two thirds to one third).
- LAY-11 Resizable panes remember their width, and the handle also works with a click.
- LAY-12 Tablets: few controls in the upper 25%, none very close to the lower edge.
### Spacing
- SPC-1 Scale in dp: 0, 2, 4, 6, 8, 10, 12, 14, 16, 20, 24, 32, 36, 40, 48, 56, 64, 72. Main units are multiples of 8.
- SPC-2 An extra value follows the multiplier rule (18dp = 8 x 2.25). Other values are findings.
- SPC-3 The official tokens exist only in Compose. In other code the same values are used by hand. [own]
### Density
- DEN-1 Targets are at least 48x48 CSS px by default. Nothing goes below that unless the user chose a dense view.
- DEN-2 Each density step takes 4dp off the height. Steps 0 to -3. Text size stays.
- DEN-3 Never denser: dialogs, snackbars, and menus for focused choices.
- DEN-4 Density does not change by itself with the window size.
- DEN-5 More information on desktop comes from layout (panes, columns, margins) first.

Edge to edge: only this was found on m3.material.io: lists extend edge to edge in compact windows, and the app bar may be
transparent on scroll. The Android system-bar rules are on developer.android.com and were not read.

## 8. States and accessibility
Sources: m3/foundations/interaction/states/state-layers, m3/foundations/interaction/states/applying-states,
m3/foundations/designing/structure, m3/foundations/designing/elements, m3/foundations/designing/flow

| State | Layer opacity | Notes |
| --- | --- | --- |
| Hover | 8% | One element at a time. Soft fade |
| Focus | 10% | Plus a visible ring for the keyboard |
| Pressed | 10% | Ripple. High emphasis |
| Dragged | 16% | Element may lift |
| Disabled | content at 38% | No hover, no focus, no press, no shadow |

- STA-1 The layer has the colour of the **content** on it ("on" role), laid over the container. Hover is no free colour.
- STA-2 One layer at a time.
- STA-3 Every state shows two signs, not colour alone.
- STA-4 Not disabled, but hidden or unavailable otherwise: FAB, tabs, navigation items, app bars, menus as a whole.
- STA-5 The bar itself has no hover state. Only its buttons.
- STA-6 Round layer 40dp, target 48dp.
- STA-7 Keyboard focus shows a ring-like indicator on the web. The pages give no thickness in their text.

Accessibility
- ACC-1 Touch target 48x48dp, 8dp apart. Pointer target at least 44x44dp. The visible icon may be 24dp.
- ACC-2 Text can grow to 200%.
- ACC-3 Selection is never shown by colour alone.
- ACC-4 Icon buttons have a spoken label with the purpose ("Search"), not the picture ("Magnifying glass").
- ACC-5 No role in the label (not "Close button"). Decorative pictures are hidden from screen readers.
- ACC-6 Several buttons with the same text on one page ("Save") get a longer spoken label.
- ACC-7 A dialog takes the focus, and closing returns it to the element that opened it.
- ACC-8 Web: one H1, no skipped heading levels, one `main`, one banner, one footer. Repeated landmarks have labels.
- ACC-9 Tab goes between components, arrows move inside a list or menu, Enter and Space activate.
- ACC-10 Every swipe or drag has a single-tap alternative.
- ACC-11 Shortcuts have two or more keys, and a page lists them.
- ACC-12 Nothing completely covers the element that has the keyboard focus (snackbar, FAB menu).
## 9. Content design
Sources: m3/foundations/content-design/style-guide/ux-writing-best-practices, .../grammar-and-punctuation,
.../word-choice, m3/foundations/content-design/notifications
- TEX-1 **Sentence case everywhere**: titles, headings, labels, menu items, navigation, app bars, buttons.
- TEX-2 No blocks of capitals.
- TEX-3 No full stop at the end of a single sentence in labels, tooltips, lists, dialog text, links. Several sentences have them.
- TEX-4 No ellipsis on buttons and menu items. Only for something in progress.
- TEX-5 "You" and "your". Never mixed with "my" on one screen. Avoid "we" and "I".
- TEX-6 Say what will happen and how to undo it, in neutral words. No alarm, no blame.
- TEX-7 Contractions are fine ("don't"). Exclamation marks only for real celebrations, never for empty states.
- TEX-8 No Latin abbreviations (e.g., etc.). No em dashes. An en dash without spaces for ranges.
- TEX-9 Commas in numbers from 1,000. No colon after a heading.
- TEX-10 No side notes in parentheses. Bold instead of italics.
- TEX-11 Button: verb, 1 to 3 words, clear about what follows. Navigation label: 1 or 2 words. FAB label: 1 or 2 words.
- TEX-12 Notification: title under 29 characters, collapsed text under 40, expanded under 80, 1 or 2 buttons of 1 or 2 words. Important word first, no app name, weekday instead of "today", no jokes, an easy way to turn them off.
- TEX-13 Emoji in notifications only sparingly, never instead of a word, never for bad news.
## 10. Mouse and keyboard on large windows
The question whether Material Web is maintained belongs to another researcher. Source here: m3/foundations/desktop/interaction,
m3/foundations/desktop/components
- DSK-1 Everything works with a single click, with the keyboard and by touch. Hover and focus are clearly visible.
- DSK-2 Dragging starts at once with a mouse, without a long press. The dragged item is translucent, valid targets are marked, invalid ones show the forbidden cursor. There is always a click alternative such as a + button.
- DSK-3 Right click opens a context menu. The same menu is reachable by an overflow button.
- DSK-4 Actions may appear on hover, but hover is never the only way.
- DSK-5 Multi-select: Ctrl+click, Shift+click for a range, dragging, Ctrl+A.
- DSK-6 Refresh: Ctrl+R **and** a visible button.
- DSK-7 No bottom sheets: context menu, side sheet without scrim, or dialog.
- DSK-8 Menus may open without animation in dense apps.
- DSK-9 On the web Google lists its Expressive versions of lists, menus, chips, text fields, sliders, progress indicators, search, nav bar and nav rail as **unavailable**. A website or Electron app has to build them itself. [own conclusion]
## 11. Gaps and conflicts
Not read, or not found
- The token tables of m3.material.io do not show their values in the page text. Sizes marked [code] come from androidx instead.
- The androidx token files still hold **baseline** values for text fields (4dp top corners, bottom line) and chips (8dp). This file follows the newer text of the site (fully round, 12dp).
- m3/building-with-m3-expressive (address from Google's sitemap) shows "page cannot be found". The same post is under /blog/.
- Not read: carousel, side sheets, divider, segmented buttons and scroll field details, most "Accessibility" and "Specs" tabs, the pages for watches and XR, dynamic colour setup pages, alt text and global writing, bidirectional layout.
- Not read, given to others: developer.android.com, release notes, the research article on design.google.
- Focus ring thickness and colour, disabled container opacity: not in the page text that was read.

Google contradicts itself
- Snackbar with two lines: 64dp in the guidelines, 68dp in the tokens.
- Contrast: colour pairs guarantee only 3:1, but small text needs 4.5:1. So measure small text, do not trust the pair.
- Navigation rail text: "3 to 7 destinations" and also "more than five: consider a modal expanded rail".
- Text resizing page still shows 24dp side padding on buttons, the button page recommends 16dp.
- Motion: springs are the new system, but page transitions still use easing and must not bounce.
- Progress in buttons: "circular for under 5 seconds", while the general rule gives this time to the loading indicator.
