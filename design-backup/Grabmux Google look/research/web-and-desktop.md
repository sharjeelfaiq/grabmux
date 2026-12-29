# Material 3 Expressive on the web and on a Windows 11 desktop app

State: 2026-12-28. Scope: (a) a marketing and help website with Next.js and Tailwind, (b) a Windows 11 app with Electron, React and Tailwind.
Marks: **[checked]** means read on the source page, in source code or in data today. **[measured]** means read from a live page with a headless browser. **[own]** is a recommendation or calculation made here. **[from memory, not checked]** means exactly that. Source numbers point to the list near the end (section 9).

## 0. The short answer

1. Google has no finished Material 3 Expressive for the web. m3.material.io says: "Material 3 Expressive is not implemented on Web." [1]
2. The design rules still apply to the web. Material says its breakpoints "apply to Android and web" [2] and publishes CSS curves that imitate its springs [3].
3. Since 2026 Material has its own desktop chapter (layout, components, interaction) [4][5][6][7]. It is written for Android apps on a desktop, but almost all of it is about large windows, mouse and keyboard, so it is the best base for the Windows app.
4. On Windows, use Material inside the window and Windows at its edges: caption buttons, snapping, window corners, system menu, contrast themes, text entry menus, file dialogs. [own, reasons in section 5]
5. In Electron 45 (Chromium 156) nearly every modern CSS motion feature works. On the website, treat `interpolate-size` and element-scoped view transitions as extras only.

## 1. Material Web and what Google recommends

| Question | Answer | Source |
| --- | --- | --- |
| Is it maintained? | Officially in maintenance mode since 2024-06-10: "not deprecated or going away, but Material Design is no longer actively staffing its development". The README still says "pending new maintainers". The roadmap, reviewed 2026-07-31, plans no new features or components | [8][9] |
| Is there still work? | Yes, and more than the notice suggests. 2.5.0 was published on 2026-07-15 and commits arrive almost daily, the last ones on 2026-12-17. Nearly all of the 15 newest are in `labs/` | [10] |
| Are there Expressive components? | Only experimental ones, in `labs/gb`: app bar, badge, button, button group, card, checkbox, chip, FAB, icon button, list, menu, nav bar, nav rail, radio, slider, snackbar, split button, switch, tabs, toolbar | [11] |
| May they be used in production? | No. `labs/README` says "experimental features that are not recommended for production" and that breaking changes can come without a major version | [12] |
| Is there anything for Tailwind? | Yes, a very useful one. `labs/gb/styles/tailwind.scss` (2026) maps Material tokens to Tailwind 4 `@theme`: color roles as `--color-*`, type as `typescale-*`, `--spacing` from the Material space unit, and a cascade order `theme, base, md, components, utilities`. It switches Tailwind's own palette and text sizes off | [13] |
| What does Google recommend for the web instead? | The Material page for the web names two things: Material Web (with the notice above) and Angular Material, "implementation may differ" | [1] |
| Does Angular Material have Expressive? | No. A maintainer answered on 2025-05-28: "We don't have plans to support expressive at the moment". The issue is still open | [14] |
| Shape library and shape morph on the web? | "Web is not currently available" | [15] |

Community libraries exist (M3E, MICL, AWC UI, seele and others are advertised in the maintenance thread [8]). None is from Google. They were not tested here.

**Recommendation [own]:** take the tokens and the rules, not the library. Write your own React components on accessible primitives, name the CSS variables `--md-sys-*` like Google does, and copy the structure of `labs/gb/styles/tailwind.scss`. The website and the Windows app can then share one theme file.

## 2. How Google's own surfaces use the language today

Method: public pages opened on 2026-12-28 without an account, reading computed fonts, sizes, corner radii, easing curves and media queries. The headless browser is not Chrome, so numbers describe the style sheets and not a pixel-perfect picture.

| Surface | What was found | What it teaches |
| --- | --- | --- |
| blog.google | Google Sans Flex, h1 36/44, radii 8, 12, 16, 24, 48, 120. **Its CSS holds the exact Material web curves**, for example `cubic-bezier(.42,1.67,.21,.9)` (4 times), `(.27,1.06,.18,1)` (9 times) and, by far most often, the effects curve `(.31,.94,.34,1)` (32 times) [measured] | The best real example. Expressive on a content website means a flexible typeface, clear radius steps, many quiet fades and very few bouncy movements |
| gemini.google | Google Sans Flex, h1 weight 320, pill buttons (36 high), one `linear()` spring in the CSS, and media queries for reduced motion, reduced transparency and forced colors [measured] | Springs are really written as `linear()` in production |
| store.google.com | Google Sans Flex, radii 24, 28, 54, 100; its own overshoot curves such as `(.25,1.4,.4,1)`; reduced motion and forced colors handled [measured] | Playful, but not the official tokens |
| android.com | Google Sans, h1 60/72, old curves `(.4,0,1,1)`, `(0,0,.2,1)`; 156 `forced-colors` and 39 `prefers-reduced-motion` blocks [measured] | Expressive pictures, classic interface |
| m3.material.io | Google Sans, h1 88/96 weight 475, radii 24, 48, 16, 4; curve `(.2,0,0,1)` only, no spring in its style sheet; a navigation rail with labels [measured] | The site of the language itself does not use expressive motion |
| design.google | Roboto and Roboto Flex, near-black background, 100px pills; animations inside `prefers-reduced-motion: no-preference` [measured] | An older, editorial style |
| workspace.google.com, google.com/chrome, google.com/photos/about, googlebook.google | Google Sans, h1 54 to 110, pill buttons 40 to 50 high, radii 16 to 36, no Material spring curves found [measured] | Large type, one filled pill as main action, many plain surfaces |
| support.google.com (help) | The page did not render reliably in the headless browser | Gap |
| YouTube on the web | The part of the CSS that loads without scripts has 8px radii and no spring curve [measured, incomplete]. A search found no report of an Expressive redesign on the web | No evidence of use |
| Google Photos on the web | Moved to Material 3 in June 2024: gallery in a rounded white container [16, search summary]. No report of Expressive on the web. The app needs a sign-in, so it was not looked at | Classic Material 3 |
| Google's app launcher on the web | Expressive redesign reported in January 2026 [17, search summary only] | Small pieces arrive one by one |
| Chrome for Windows and Mac | Vertical tabs since 2026-04-07 [18]. The three-dot menu was redesigned with bigger shortcut buttons, labelled sections and rounded containers in Chrome 158 [19, search summary]; the flag is called "App Menu Glow Up" and is on by default [20] | Expressive ideas (grouping, containers), no bouncing |
| Chrome downloads page | Plain cards: radius 8px, small shadow, title weight 500, inactive items without shadow and with a struck-through name, color for errors [21][22] | A good pattern for a download list: quiet cards, color only for errors |
| Chrome settings | Cards at most 680px wide, rows 48px (one line) and 64px (two lines), toolbar 56px, buttons 36px high with 100px radius [22]. A redesign (`kSettingsRefresh2026`) exists but is **off by default**: menu 260px wide that collapses to 72px, in 100ms [20][23] | On desktop, Chrome uses 36px buttons, below Material's 48px for touch |
| ChromeOS, now Googlebook OS | Press: Expressive has come to the desktop with Googlebook OS, the Android-based successor of ChromeOS [24, search summary] | The first real desktop use; no public pixel rules found beyond [4] and [25] |
| Android desktop windowing | The system draws a header bar with minimize, maximize and close. Apps may use the middle of it for navigation or search [25] | The same split of work as Electron's window controls overlay |

Conclusion [own]: outside Android, Google itself uses the language in small doses. Copying the phone look onto a website or a Windows app would be more "Material" than Google is.

## 3. What the rules say for large windows

### 3.1 Breakpoints ("window size classes" was renamed to "breakpoints")

| Name | Width | Panes | Navigation |
| --- | --- | --- | --- |
| Compact | below 600 | 1 | Navigation bar |
| Medium | 600 to 839 | 1, or 2 with little content | Rail, or bar with few destinations |
| Expanded | 840 to 1199 | 2 (or 1) | Rail |
| Large | 1200 to 1599 | 2 (or 1) | Rail, collapsed or expanded |
| Extra-large | 1600 and more | 2, at most 3 | Expanded rail by default is suggested |

Sources [2][26][27]. One dp is one CSS pixel for this purpose [own]. Material does not agree with itself at medium: the breakpoint table says navigation bar, the desktop chapter says rail from medium upwards [2][6]. For the Windows app follow the desktop chapter. Tailwind's defaults (640, 768, 1024, 1280, 1536 [from memory, not checked]) differ, so set them in `@theme`.

- Fixed pane 412 wide, resting widths when resized 360 and 412, side sheet at most 400, gap and outer margin 24 [26][27].
- A single pane on desktop must be capped and centered "to avoid looking like a stretched phone UI" [5].
- Remember the pane width a person chose, also after a restart [27].

### 3.2 Rail or top tabs

- Rail: 3 to 7 destinations, always on the leading edge, never hidden when collapsed, each item with an icon **and** a label. Items may fill the width, the click area always must [28].
- Tabs: group related content inside a pane, below the app bar. They do not replace the rail as main navigation; both can be combined [28][29].
- For large windows Material says: rail for the app, "tabs or other components directly in the pane" for sorting, filtering and secondary navigation [26].
- Microsoft allows both: top navigation with 5 or fewer equal destinations or when more room for content is needed, left navigation with 5 to 10 [30]. Its thresholds are 640 and 1007 [30].
- **Recommendation [own]:** a rail in the app from 600 upwards, settings pinned at its bottom, tabs only inside a page. On the website a normal top bar, because a rail is for apps. m3.material.io itself uses a rail; whether Google's marketing sites avoid it was not checked one by one.

### 3.3 Text width

- Material: 40 to 60 characters per line at every breakpoint [2]. WCAG 1.4.8 (AAA): at most 80 [31]. Set help text to about `max-width: 60ch`. `ch` is the width of "0", so real lines come out a little longer [from memory, not checked].
- Windows settings pages: at most about 1000 to 1100 pixels [32]. Chrome uses 680 [22].

### 3.4 Density

- "Show more information in a denser layout. Don't simply scale elements" [4]. Buttons and fields keep their default width and are not stretched across the pane [6].
- Material's density page still asks for 48 by 48 CSS pixels as the default target [33]. The Android desktop guide is looser: pointer targets "can be smaller than the standard 48 x 48 dp" and buttons should not have invisible oversized targets [34]. WCAG 2.5.8 (AA) needs 24 by 24 or enough distance [35]. Chrome uses 36px buttons [22].
- Density must not change by itself with the window width [33].
- **Recommendation [own]:** website 48 for main actions; app 36 to 40 for controls, 48 or 64 for list rows, never below 24. Use `@media (pointer: coarse)` to go back to 48, because Windows laptops can have touch screens.

### 3.5 Mouse, keyboard, focus

| Topic | Rule | Source |
| --- | --- | --- |
| Hover | A quiet fading layer on the control. Hover may reveal secondary actions, but never as the only way | [7][36] |
| Focus | Ring around the element for the keyboard. Material Web: 3px, only with `:focus-visible` | [36][37] |
| Escape | Closes menus, dialogs and sheets; in a text field it leaves the typed text alone | [38] |
| Order | Focus follows the visible order of panes. On opening a modal, focus goes in, and on closing back to where it came from | [27] |
| Right click | A context menu for the item, also reachable through an overflow button. Every main task must work with left clicks alone | [7][34] |
| Selection | Ctrl and click, Shift and click, drag a box, Ctrl and A | [7] |
| Drag and drop | Starts at once, valid targets get a border, there is always a click alternative | [7] |
| Refresh | Ctrl and R plus a visible button | [7] |
| Cursor | Hand for links and linked pictures, arrow for controls, I-beam for text, resize arrows on edges | [38] |
| Menus | On desktop they may open at once without animation. Items can show shortcuts, submenus are fine | [39] |
| Tooltips | Only for controls without a text label. 4 from a control with an edge, 8 from plain text. Gone 1.5 seconds after leaving. One at a time. Nothing critical inside | [40] |
| Tooltip access | WCAG 1.4.13: can be closed without moving the pointer, can be hovered, stays until dismissed. Material's 1.5 seconds is about after leaving, so both fit | [41] |
| Carousels | Previous and next on hover or focus, plus a "Show all" button. Shift and wheel scrolls sideways | [6] |
| Scroll bars | The Material pages read here say nothing about their look | gap |

### 3.6 Dialogs, side sheets, bottom sheets

- "On desktop, bottom sheets often require excessive cursor travel." Replace them: long press or overflow becomes a context menu, tools and options become a side sheet without a scrim, a decision becomes a dialog [6]. If one stays, it must be detached from the bottom edge [6].
- Full-screen dialogs are for compact windows [42].
- Dialog buttons: Material puts the confirming action at the far right [42]. Microsoft puts the "do it" buttons left and the safe button at the far right [43]. See 5.2.

## 4. Motion with today's CSS

### 4.1 Browser support

Data: MDN browser-compat-data 8.1.14 [44]. Current browsers: Chrome 159, Safari 27.3, Firefox 162. Electron 45.8.2 of 2026-12-18 contains Chromium 156 [45]. Numbers are the first full version.

| Feature | Chrome | Safari | Firefox | Electron 45 | Use on the website |
| --- | --- | --- | --- | --- | --- |
| `linear()` easing | 113 | 17.2 | 112 | yes | yes |
| View transitions, same document | 111 | 18 | 144 | yes | yes |
| View transition types, `view-transition-class` | 125 | 18.2 | 147 and 144 | yes | yes |
| View transitions, cross-document | 126 | 18.2 | 162 (2026-12-08) | yes | yes, falls back to a normal page load |
| Transition scoped to one element (`Element.startViewTransition`) | 147 | no | no | yes | no |
| `@starting-style` | 117 | 17.5 | 129 | yes | yes |
| `transition-behavior: allow-discrete` | 117 | 17.4 | 129, but **not for `display`** | yes | yes, closing jumps in Firefox |
| `interpolate-size`, `calc-size()` | 129 | no (`interpolate-size` in preview) | no | yes | only as an extra |
| `corner-shape` | 139 | 27.3 (December 2026) | preview only | yes | only as an extra, `border-radius` stays the base |
| `clip-path: shape()` | 135 | 18.4 | 148 | yes | yes |
| Scroll-driven animations | 115 | 26 | 159 | yes | technically yes, see 4.4 |
| Animations triggered by scrolling (`animation-trigger`) | 146 | no | no | yes | no |
| Popover, `<dialog>` with `closedby` | 114, 134 | 17, 27.3 | 125, 141 | yes | popover yes; keep a close button and Escape |
| Anchor positioning (`anchor-name`) | 125 | 26 | 147 | yes | yes, with a simple fallback |
| `scrollbar-color` | 121 | 26.2 | 64 | yes | yes |
| `light-dark()`, `color-mix()` | 123, 111 | 17.5, 16.2 | 120, 113 | yes | yes |
| `prefers-reduced-motion` / `prefers-contrast` / `forced-colors` | 74 / 96 / 89 | 10.1 / 14.1 / 16 | 63 / 101 / 89 | yes | yes, required |
| `prefers-reduced-transparency` | 118 | no | behind a flag | yes | extra |

### 4.2 Springs

Material's own values for the web, for animations without interruption or gestures [3]:

| Token | `cubic-bezier` | Duration |
| --- | --- | --- |
| Expressive fast spatial | .42, 1.67, .21, .90 | 350ms |
| Expressive default spatial | .38, 1.21, .22, 1 | 500ms |
| Expressive slow spatial | .39, 1.29, .35, .98 | 650ms |
| Standard fast, default, slow spatial | .27, 1.06, .18, 1 | 350, 500, 750ms |
| Effects fast (both schemes) | .31, .94, .34, 1 | 150ms |
| Effects default (both schemes) | .34, .80, .34, 1 | 200ms |
| Effects slow (both schemes) | .34, .88, .34, 1 | 300ms |

- Spatial curves are for position, size, rotation and corners. Effects curves are for color and opacity and must never overshoot [46].
- The expressive scheme is for most situations and key moments, the standard scheme "should be used for utilitarian products" [46]. **Recommendation [own]:** standard scheme as the default for a download tool, expressive only for one or two moments, such as pressing the main button or a finished download.
- Calculated here from the official Compose springs (damping .6, stiffness 800) [own calculation, 47]: the real fast expressive spring overshoots 9.5%, the official curve 9.2%. The default one overshoots 1.5%, the curve 1.4%. So the simple curves are good enough and `linear()` is only needed for true spring shape. The `linear()` form of the fast one:

```css
--spring-fast: linear(0, .038 3%, .135 6%, .242 8.5%, .532 14.5%, .75 19.5%, .915 24.5%,
  1.022 29.5%, 1.088 36.5%, 1.094 41%, 1.08 46.5%, 1.018 61%, .999 69%, .991 80.5%, 1); /* 347ms */
```

- A CSS easing does not carry the speed of an interrupted movement over, as a real spring does [from memory, not checked]. For dragging use a small JavaScript spring, or none.

### 4.3 Shape morphs

- Simple: transition `border-radius` between two fixed pixel values (for example 20 to 12 while pressed). Do not go from `9999px`, because most of the time nothing visible happens [from memory, not checked].
- Free shapes: transition `clip-path: shape()` or `path()`. Both need the same number and kind of commands [from memory, not checked]. `clip-path` also cuts off focus rings and shadows, so put it on an inner layer [from memory, not checked].
- `corner-shape` gives squircles and cut corners, a visual extra. Electron also has `-electron-corner-smoothing`, marked experimental [48]. Windows itself uses plain rounded corners, so neither is needed.
- With reduced motion, Material says: "Disable decorative effects like parallax or shape morphing" [49].

### 4.4 Page changes

- Material's patterns: container transform (card to detail), forward and backward (small slide with fade), lateral (tabs), top level (quick fade out, then fade in, no slide). Rail destinations use top level [50].
- Next.js: works in the App Router without configuration, through React's `<ViewTransition>` (React 19.3). Without browser support the app works normally [51]. Cross-document transitions (`@view-transition { navigation: auto }`) only run on real page loads. Links of `next/link` change the page inside one document, so they need the React way [own conclusion from 51, 52].
- Cross-document rules: same origin, both pages opt in, Chrome gives up after four seconds. Avoid `blocking=render` unless you measure it. Prerendering with speculation rules helps [52].
- "Predictive" page changes (the preview while dragging back on Android) have no counterpart on Windows. On the website the nearest legal means is prerendering plus a short transition [own]. A scroll-driven or gesture-driven version was not researched.
- Desktop: small elements over short distances may move faster than on a phone, large ones over long distances slower or simpler [4].
- Enter and leave of dialogs and menus: `@starting-style` plus `transition-behavior: allow-discrete`. In Firefox the leaving part jumps [44].
- Scroll-driven animations are supported now, but the owner's house rules forbid fades on every section, parallax and hover movement. A thin reading progress line on a long help page is the only use that fits, and it is optional [own].

### 4.5 Preferences

- `prefers-reduced-motion`: "subtle fades instead of intense sliding or scaling" [49], so keep short opacity changes and remove movement, morphing and autoplay. React does not do this for view transitions by itself; its documentation asks you to add the media query [53].
- `prefers-contrast: more`: use Material's higher-contrast color roles, add outlines, drop tonal differences as the only border [own].
- `forced-colors: active` (Windows contrast themes): the browser removes `box-shadow`, `text-shadow` and gradients [54]. So everything that is separated only by tone or shadow needs a real border. Chrome's own pages do this: "Use border instead of box-shadow (which does not work) in Windows HCM" [21]. Use system colors such as `Canvas`, `CanvasText`, `ButtonText`, `Highlight`. Do not use `forced-color-adjust: none` except for color samples and pictures [own].

### 4.6 Speed

- Core Web Vitals, at the 75th percentile and separately for mobile and desktop: LCP up to 2.5s, INP up to 200ms, CLS up to 0.1 [55].
- Animate only `transform` and `opacity`. Avoid anything that causes layout or paint. Use `will-change` rarely [56]. `border-radius` and `clip-path` cause paint, so use them on small elements only [from memory, not checked].
- LCP: the headline and first picture are visible in the HTML from the start, never faded in. Load that picture with high priority [from memory, not checked]. INP: change the look of the control first, do heavy work afterwards (`scheduler.yield` in Chrome 129 and Firefox 142, not in Safari [44]). CLS: fixed sizes for pictures and a fallback font with `size-adjust` (Chrome 92, Safari 17, Firefox 92 [44]); `next/font` does this for you [from memory, not checked].
- A flexible typeface with many axes is a large file. Load only the axes that are used [own].
- The page must be complete without any animation library. All curves above are plain CSS, so the website needs no script for motion except React's view transitions [own].

## 5. Where Material and Windows 11 collide

### 5.1 What Microsoft says, and what to do

| Topic | Windows 11 | Material | Decision for the app [own] |
| --- | --- | --- | --- |
| Title bar | 32px high, 48px with a search field or a person picture. Icon 16px, empty space drags, double click maximizes, right click shows the system menu. Everything looks dimmed when the window is inactive [57] | A header bar with room in the middle [25] | Merge them: a 48px bar only if search or the link field is in it, otherwise 32px. Copy the dimming |
| Caption buttons | Full height, no rounded background, states for rest, hover, pressed, inactive [57]. Hovering maximize shows Snap Layouts; Microsoft advises letting the platform draw the buttons [58] | None | **Never draw them.** `titleBarStyle: 'hidden'` plus `titleBarOverlay` with `color`, `symbolColor`, `height`, updated by `setTitleBarOverlay` on theme change [59][60]. Keep content inside `env(titlebar-area-*)` [59] |
| Window frame | Corners 8px, square when snapped or maximized. Do not customize border and shadow [58][61] | Large radii | Leave it to Windows. Do not round the page itself |
| Mica | An opaque material that picks up the wallpaper, for the base layer, visible in the title bar, used once [62] | Color comes from tonal surfaces | Optional. Default: a solid `surface`, because Mica changes the tint under Material's colors. If used: `backgroundMaterial: 'mica'` (Windows 11 22H2 and later [60]) only behind rail and title bar. Mica with a frameless window has an open Electron bug (41676, jiggles when shown) [63] |
| Corners | 4px for controls, 8px for flyouts and dialogs [61] | Pills and 12 to 28 | Material inside the window. This is the visible brand, and no function depends on it. Menus drawn by Windows stay as they are |
| Accent color | A personal choice of the user that apps can take up [64] | A color scheme from one source color | Brand scheme by default. Leave the window border to Windows (`accentColor` follows the system by default [60]). A switch "Use the Windows accent color" could feed `systemPreferences.getAccentColor()` [65] into the scheme. Do not use the CSS color `AccentColor`: in Chrome it is a fixed blue outside installed web apps [44] |
| Focus ring | Two lines: 2px outside, 1px inside in the opposite color, 1px away from the control. Colors may be branded [66] | One ring, 3px [37] | A two-tone ring: 2px `outline` in the primary role, plus a 1px inner line in the surface color. It is visible on every background and near both rules |
| Font | One font in the whole app, Segoe UI Variable recommended, at least 12px regular or 14px semibold, sentence case [67] | Brand typeface allowed, larger sizes | Brand font for headings, one legible font for the rest. Body 14, never below 12. Fallback `"Segoe UI Variable", "Segoe UI", system-ui` |
| Motion | "Fast, direct": 83, 167, 250, 333ms, and elastic only for a strong entrance [68] | 350 to 650ms with overshoot | Effects curves and the standard scheme, at most about 350ms. Expressive only for small controls |
| Context menu | People expect the same look and behavior everywhere, use the platform's menu where possible [58] | Rounded menu in brand colors [39] | Text fields and links: native `Menu.popup`. Items of the app (a download): may be a Material menu, but with Shift and F10, the menu key, arrow keys, first letters and Escape [keys from memory, not checked] |
| Settings | Last item of the navigation, pinned to the bottom. One scrolling column, cards with name, description and the control on the right, expander for details (one level), effect at once without a save button, "About" at the end, theme choice "Light, Dark, Use system setting" [32] | Lists in rounded groups | They fit together: Microsoft's order and behavior, Material's tonal cards |
| Dialog buttons | Action left, safe button far right [43] | Confirm far right [42] | A real contradiction. Follow Windows for destructive questions and use words such as "Delete file" and "Keep file", so the place matters less. Be the same everywhere. Native file dialogs always |
| Scroll bars | A thin indicator that turns into a normal scroll bar when the mouse is over it [69] | No rule found | Leave them to Chromium. Only `scrollbar-color` and `scrollbar-gutter: stable`. Forced colors resets `scrollbar-color` anyway [54] |
| Contrast themes | Must work, usually 7:1 or more. Left Alt, left Shift, PrtScn switches them on [70] | Contrast levels of the scheme | Windows wins completely |
| Tooltips | Never contain controls and never repeat visible text. Use sparingly [71] | Plain and rich, rich ones may have buttons [40] | Plain ones only. Rich content goes into a popover opened by click |

### 5.2 How well-liked cross-platform apps solve it

- **VS Code** [checked in source, 72]: own title bar by default (35px high in code), but window controls default to `native`. Settings to go back to the native title bar, to follow the Windows border color or the theme, and to switch the control style. Its own look inside, Windows at the edge, and a way back.
- **Signal Desktop** [checked in source, 73]: hides the title bar only on macOS and keeps the standard Windows title bar. The simplest correct answer.
- **Bitwarden** [checked in source, 74]: the same, `hiddenInset` only on macOS.
- **Chrome** [22][20]: own Material look inside, own pages adapt to contrast themes.
- One bug report about another Electron app shows what goes wrong with self-drawn caption buttons: no Snap menu on hover, no dragging, no Win and arrow snapping [75, search summary].
- Slack, Discord, Spotify, 1Password: no checkable first-hand source was found. Not described here.

## 6. What this means for the website

1. Theme: color roles, five type roles, one radius scale, one 4px or 8px spacing scale, as `@theme` variables after Google's own Tailwind file [13].
2. One filled pill button per screen as main action (Google's sites: 40 to 50 high [measured]), all others tonal or as text.
3. Large but calm type: h1 between 36 and 72 on the measured product pages. Expression comes from size, weight and one strong color area.
4. Help pages: text column of 40 to 60 characters, list of articles at the left from 840 upwards, "On this page" at the right only from 1200 upwards [own, from the panes in 3.1].
5. Motion: fades 150 to 200ms, press feedback on the main button, one shared-element transition from a help card to its article. Nothing else.
6. House rules win over Material where they differ: no movement on hover, no pill labels above every section, no identical feature cards, no blurred panels.

## 7. What this means for the Windows app

1. Rail from 600, collapsed with labels, expanded from 1600 or by choice. One pane at 600 to 839, list and detail from 840.
2. Download list: rows or quiet cards after Chrome's downloads page, name in weight 500, color only for errors and progress.
3. Details in a side sheet without a scrim, decisions in a dialog, no bottom sheets.
4. Native: caption buttons, system menu, file and folder dialogs, notifications, tray menu, text field menu.
5. Test at 100, 150 and 200% scaling, snapped to 1/2, 1/3 and 1/4 of the screen [58], in all contrast themes, with the keyboard only, and with animations switched off in Windows.

## 8. Gaps

- YouTube, Google Photos (signed in), Gmail and Google Help on the web could not be judged properly. No sign-in was used. Claims about them rest on search summaries where marked.
- Android Authority and one 9to5Google page refused or returned nothing, so [17], [19] and [24] are search summaries.
- No Material rule for scroll bars was found. "Predictive back" for the web was not found.
- Whether `labs/gb` will ever become stable is not stated anywhere. The official text and the daily commits contradict each other.
- Nothing was rendered in a real Electron window or measured with Lighthouse here.
- No user research was found that compares native and own title bars.

## 9. Sources (all opened 2026-12-28 unless marked)

m3 = https://m3.material.io, ms = https://learn.microsoft.com/en-us/windows/apps, gh = https://github.com

1. m3/develop/web
2. m3/foundations/layout/breakpoints/overview
3. m3/styles/motion/overview/specs ("Web: Convert springs to curves")
4. m3/foundations/desktop/overview
5. m3/foundations/desktop/layout
6. m3/foundations/desktop/components
7. m3/foundations/desktop/interaction
8. gh/material-components/material-web/discussions/5642
9. gh/material-components/material-web, README.md and docs/roadmap.md
10. gh/material-components/material-web, releases and commits
11. gh/material-components/material-web/tree/main/labs/gb/components
12. gh/material-components/material-web/blob/main/labs/README.md
13. gh/material-components/material-web/blob/main/labs/gb/styles/tailwind.scss
14. gh/angular/components/issues/31206
15. m3/styles/shape/shape-morph
16. https://9to5google.com/2024/06/18/google-photos-material-3-redesign/ (search summary)
17. https://9to5google.com/2026/01/26/google-app-launcher-m3e-redesign/ (search summary)
18. https://9to5google.com/2026/04/07/google-chrome-vertical-tabs/
19. https://www.androidauthority.com/google-chrome-three-dot-menu-redesign-rollout-3743099/ (search summary)
20. gh/chromium/chromium, chrome/browser/ui/ui_features.cc and chrome/browser/flag_descriptions.h (main, 162)
21. gh/chromium/chromium, chrome/browser/resources/downloads/item.css; the contrast comment is in ui/webui/resources/cr_elements/cr_dialog/cr_dialog.css
22. gh/chromium/chromium, ui/webui/resources/cr_elements/cr_shared_vars.css and cr_button/cr_button.css
23. gh/chromium/chromium, chrome/browser/resources/settings/settings_ui/settings_ui.css
24. https://www.pcworld.com/article/3241100/googles-new-googlebook-os-is-basically-android-for-laptops.html (search summary)
25. https://developer.android.com/design/ui/desktop/guides/system/system-bars
26. m3/foundations/layout/breakpoints/large-extra-large
27. m3/foundations/layout/scaffold/panes
28. m3/components/navigation-rail/guidelines
29. m3/components/tabs/guidelines
30. ms/design/controls/navigationview
31. https://www.w3.org/WAI/WCAG22/Understanding/visual-presentation.html
32. ms/design/app-settings/guidelines-for-app-settings
33. m3/foundations/layout/grids-spacing/density
34. https://developer.android.com/design/ui/desktop/guides/interaction/pointer-interactions
35. https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html
36. m3/foundations/interaction/states/applying-states
37. gh/material-components/material-web/blob/main/docs/components/focus-ring.md
38. m3/foundations/interaction/inputs
39. m3/components/menus/guidelines
40. m3/components/tooltips/guidelines
41. https://www.w3.org/WAI/WCAG22/Understanding/content-on-hover-or-focus.html
42. m3/components/dialogs/guidelines
43. ms/design/controls/dialogs-and-flyouts/dialogs
44. gh/mdn/browser-compat-data (npm package 8.1.14)
45. https://releases.electronjs.org/releases.json
46. m3/styles/motion/overview/how-it-works
47. gh/androidx/androidx, compose/material3, tokens/ExpressiveMotionTokens.kt and StandardMotionTokens.kt
48. gh/electron/electron/blob/v45.8.2/docs/api/corner-smoothing-css.md
49. m3/styles/motion/transitions/applying-transitions
50. m3/styles/motion/transitions/transition-patterns
51. https://nextjs.org/docs/app/guides/view-transitions (updated 2026-11-16)
52. https://developer.chrome.com/docs/web-platform/view-transitions/cross-document
53. https://react.dev/reference/react/ViewTransition
54. https://developer.mozilla.org/en-US/docs/Web/CSS/@media/forced-colors
55. https://web.dev/articles/vitals
56. https://web.dev/articles/animations-guide
57. ms/design/basics/titlebar-design
58. ms/get-started/make-apps-great-for-windows
59. gh/electron/electron/blob/v45.8.2/docs/tutorial/custom-title-bar.md
60. gh/electron/electron/blob/v45.8.2/docs/api/browser-window.md and structures/base-window-options.md
61. ms/design/signature-experiences/geometry
62. ms/design/style/mica
63. gh/electron/electron/issues/41676 (title and state only)
64. ms/design/style/color
65. gh/electron/electron/blob/v45.8.2/docs/api/system-preferences.md
66. ms/design/input/guidelines-for-visualfeedback
67. ms/design/signature-experiences/typography
68. ms/design/signature-experiences/motion
69. ms/design/controls/scroll-controls
70. ms/design/accessibility/high-contrast-themes
71. ms/design/controls/tooltips
72. gh/microsoft/vscode, src/vs/workbench/electron-browser/desktop.contribution.ts and src/vs/platform/window/common/window.ts
73. gh/signalapp/Signal-Desktop, app/main.main.ts
74. gh/bitwarden/clients, apps/desktop/src/main/window.main.ts
75. https://discuss.ai.google.dev/t/bug-windows-11-antigravity-app-v2-32-2-custom-titlebar-missing-titlebaroverlay-icons-min-max-close-cannot-be-dragged-resized-and-breaks-win-arrow-snapping/202210 (one report, search summary)

## 10. Checklist: website

### Clearly follow
- [ ] Layout changes at 600, 840, 1200 and 1600, set as Tailwind breakpoints. [2]
- [ ] Running text has 40 to 60 characters per line, never more than 80. [2][31]
- [ ] A single column on a wide screen is capped and centered. [5]
- [ ] Buttons and fields keep their width on wide screens. [6]
- [ ] Colors are used only through roles (`primary`, `on-primary`, `surface`...), and no raw hex value stands in a component. [13]
- [ ] Color and opacity use an effects curve without overshoot; only position, size and corners use a spatial curve. [46]
- [ ] Every curve comes from the table in 4.2. [3]
- [ ] Every control has a visible ring with `:focus-visible`. [36][37]
- [ ] Nothing is reachable by hover alone. [7]
- [ ] With `prefers-reduced-motion: reduce` nothing slides, scales or morphs, short fades may stay. [49]
- [ ] View transitions have their own reduced-motion rule. [53]
- [ ] With `forced-colors: active` every card, button and field still has a visible edge. [54]
- [ ] LCP up to 2.5s, INP up to 200ms, CLS up to 0.1, at the 75th percentile. [55]
- [ ] Repeated or larger animations use only `transform` and `opacity`. [56]

### Adapt
- [ ] Tokens after Google's Tailwind file, but no dependency on `labs/`. [12][13]
- [ ] Main actions are 48 high or have a 48 target; links in text are the exception. [33][35]
- [ ] At most one shared-element transition per navigation, made with React's `<ViewTransition>`. [51]
- [ ] `corner-shape` and `interpolate-size` are only used where the page is also right without them. [44]
- [ ] Expressive movement on at most one element per screen. blog.google does it with 4 of roughly 80 curves. [measured]
- [ ] A bottom sheet is used only below 600, otherwise a menu or dialog. [2][6]
- [ ] Brand typeface instead of Google Sans, with the five Material type roles. [own]

### Leave to the platform
- [ ] Scroll bars, text selection, context menu and page zoom are the browser's. [own]
- [ ] The page works fully without view transitions, as the browser then simply changes the page. [51]
- [ ] No imitation of Android gestures such as predictive back. [own]
- [ ] Navigation is a normal top bar with real links; the rail belongs to apps. [own]

## 11. Checklist: Windows app

### Clearly follow
- [ ] Rail from 600 upwards with 3 to 7 destinations, each with icon and label. [6][28]
- [ ] Tabs only inside a page, never as a second main navigation. [26][29]
- [ ] Two panes from 840, at most three from 1600, fixed pane 360 or 412, margins 24. [26][27]
- [ ] The chosen pane width survives a restart. [27]
- [ ] No bottom sheets: context menu, side sheet without scrim, or dialog. [6]
- [ ] A right click on an item opens its menu, and a visible button opens the same one. [7]
- [ ] Ctrl and click, Shift and click and Ctrl and A select in lists. [7]
- [ ] Dropping a link or file shows a border on the target, and there is a click alternative. [7]
- [ ] Escape closes the top layer, and focus returns to the control that opened it. [27][38]
- [ ] Icon-only buttons have a tooltip; buttons with text have none. [40][71]
- [ ] Settings: last in the rail, one column up to 1000 or 1100, effect at once, "About" at the end. [32]
- [ ] Theme choice reads "Light", "Dark", "Use system setting". [32]

### Adapt
- [ ] Controls 36 to 40 high for the mouse, 48 with `pointer: coarse`, never below 24. [22][33][34][35]
- [ ] Standard motion scheme, at most about 350ms, small elements faster; menus open at once. [4][39][46][68]
- [ ] Expressive spring only for pressing the main button and for a finished download. [own]
- [ ] Two-tone focus ring (2px and 1px). [37][66]
- [ ] Material radii inside the window, no radius on the window itself. [61]
- [ ] Brand scheme as default, Windows accent color as an option through `getAccentColor()`. [64][65]
- [ ] Mica only as an option and only behind rail and title bar; the default is a solid surface. [62][63]
- [ ] Text at least 12px, body 14px, sentence case. [67]
- [ ] Dialog buttons have verbs, the safe choice always exists, and the order is the same everywhere. [42][43]
- [ ] Title bar elements are dimmed when the window is inactive. [57]

### Leave to the platform
- [ ] Caption buttons come from `titleBarOverlay`, and hovering maximize shows Snap Layouts. [58][59]
- [ ] Overlay colors change with the theme through `setTitleBarOverlay`. [60]
- [ ] No content under the caption buttons (`env(titlebar-area-width)`). [59]
- [ ] Empty title bar space drags, double click maximizes, right click shows the system menu. [57]
- [ ] Window corners, border and shadow are untouched. [58][61]
- [ ] Contrast themes override every brand color; checked in all of them. [54][70]
- [ ] Native file dialogs, notifications, tray menu and text field menu. [own, 58]
- [ ] Scroll bars are Chromium's, at most colored with `scrollbar-color`. [own, 69]
- [ ] The window works at 1/2, 1/3 and 1/4 of the screen. [58]
