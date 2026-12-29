# Material 3 Expressive in Google's source code

State: 2026-12-28. All sizes in dp (use as px in CSS, dp in React Native). Text in sp.

## 0. Sources and how to read this

| Key | What | Version |
|---|---|---|
| MAIN | github.com/androidx/androidx, `compose/material3/material3/src/commonMain/kotlin/androidx/compose/material3/` | commit `6f27f89763fe` (2026-12-23). Newer than 1.6.0-alpha03. Token set 41.1.19 (menus 24.1.2, colors v0_210) |
| 1.5.0 | same folder, newest stable release (2026-11-18) | commit `919e948eaa35` |
| MDC | github.com/material-components/material-components-android, `docs/` | commit `3271f491bca4` (2026-12-23). Newest stable release: 1.14.0 (2026-05-13) |
| WEB | github.com/material-components/material-web, `labs/gb/` (Google's own CSS of the expressive components, "labs" = not final) | commit `86a9ab8b346e` (2026-12-17) |
| SITE | page data of m3.material.io | content version `2026-12-17_12-20-16` |

Numbers are from MAIN unless a line says otherwise. Section 16 lists where stable 1.5.0 differs. File names are in brackets. "Calculated" means worked out here from Google's numbers, not published by Google.

**Status in Compose 1.5.0 (release notes, developer.android.com)**

| Status | Components |
|---|---|
| Stable | Button sizes and shapes, ToggleButton (4 kinds), ButtonGroup, SplitButton, expressive and segmented ListItem, FloatingToolbar, expressive menus, wavy progress, expressive chips and text fields, MaterialExpressiveTheme, MotionScheme, Slider with state. Also without an experimental mark in the 1.5.0 and MAIN files: FAB menu, ShortNavigationBar, WideNavigationRail |
| Experimental | LoadingIndicator, MaterialShapes (and toPath/toShape), AppBarWithSearch, standalone BottomSheet, carousel parallax (stable from 1.6.0-alpha03). ModalBottomSheet.kt still has 4 `ExperimentalMaterial3Api` marks, in 1.5.0 and MAIN |
| Only in MAIN, not in 1.5.0 | FloatingNavigationBarItem (FloatingNavigationBar.kt) |

**Replaced or no longer recommended (SITE, MDC docs)**

| Old | Use now |
|---|---|
| Segmented button | Connected button group |
| Bottom app bar | Docked toolbar (64 high) |
| Navigation bar, 80 high | Flexible navigation bar, 64 high (`ShortNavigationBar`) |
| Navigation rail (baseline) | Collapsed wide rail |
| Navigation drawer | Expanded wide rail |
| Indeterminate circular progress (most uses, waits under 5 s) | Loading indicator |
| Stacked small FABs, speed dial | FAB menu |
| Small button padding 24 | 16 |
| Square-cornered menu and list | Vertical (segmented) menu, expressive list. The old ones stay available |
| Search view with divider line | "Contained" search |
| Slider with `value` | Slider with `SliderState` |

## 1. Motion scheme [MotionScheme.kt, ExpressiveMotionTokens.kt, StandardMotionTokens.kt]

Spatial = position, size, rotation, corners. Effects = color, opacity (never overshoots).
`MaterialTheme` uses **standard** by default; `MaterialExpressiveTheme` uses **expressive**. The numbers are the same in 1.5.0 and MAIN.

| Token | Damping ratio | Stiffness | CSS curve published by Google | Duration published by Google |
|---|---|---|---|---|
| Expressive fast spatial | 0.6 | 800 | cubic-bezier(0.42, 1.67, 0.21, 0.90) | 350 ms |
| Expressive default spatial | 0.8 | 380 | cubic-bezier(0.38, 1.21, 0.22, 1.00) | 500 ms |
| Expressive slow spatial | 0.8 | 200 | cubic-bezier(0.39, 1.29, 0.35, 0.98) | 650 ms |
| Expressive fast effects | 1 | 3800 | cubic-bezier(0.31, 0.94, 0.34, 1.00) | 150 ms |
| Expressive default effects | 1 | 1600 | cubic-bezier(0.34, 0.80, 0.34, 1.00) | 200 ms |
| Expressive slow effects | 1 | 800 | cubic-bezier(0.34, 0.88, 0.34, 1.00) | 300 ms |
| Standard fast spatial | 0.9 | 1400 | cubic-bezier(0.27, 1.06, 0.18, 1.00) | 350 ms |
| Standard default spatial | 0.9 | 700 | cubic-bezier(0.27, 1.06, 0.18, 1.00) | 500 ms |
| Standard slow spatial | 0.9 | 300 | cubic-bezier(0.27, 1.06, 0.18, 1.00) | 750 ms |
| Standard fast effects | 1 | 3800 | cubic-bezier(0.31, 0.94, 0.34, 1.00) | 150 ms |
| Standard default effects | 1 | 1600 | cubic-bezier(0.34, 0.80, 0.34, 1.00) | 200 ms |
| Standard slow effects | 1 | 800 | cubic-bezier(0.34, 0.88, 0.34, 1.00) | 300 ms |

Curves: SITE, styles/motion/overview/specs, table "Web: Convert springs to curves". Google says: use real springs where possible, curves only for animations that are not interrupted and not driven by a gesture.
MDC (docs/theming/Motion.md) lists only the standard numbers as defaults, and SITE says the springs are "not added to components" there.

### 1a. linear() that Google publishes: only one, for expressive fast spatial [WEB _button-group-tokens.scss]

```css
/* 350ms */
linear(0, 0.099, 0.317, 0.561, 0.775, 0.934, 1.034, 1.083, 1.095, 1.084, 1.063, 1.04, 1.02, 1.005, 0.996, 0.992, 0.991, 0.992, 0.994, 0.996, 1)
```

The spring formula with damping 0.6 and stiffness 800 gives the same 21 numbers to three decimals (last step rounded to 1), so the other springs can be converted the same way.

### 1b. linear() for the other springs: none published. Calculated with the same formula

Time = until the value stays within 0.5% of the target. This is shorter than Google's durations above, which belong to the bezier curves.

| Spring | Overshoot | Peak at | Time | linear() |
|---|---|---|---|---|
| Exp. fast spatial | 9.5% | 138 ms | 330 ms | use Google's list above with 350 ms |
| Exp. default spatial | 1.5% | 268 ms | 370 ms | `linear(0, 0.054, 0.176, 0.326, 0.475, 0.611, 0.725, 0.816, 0.885, 0.935, 0.969, 0.992, 1.005, 1.012, 1.015, 1.015, 1.014, 1.011, 1.009, 1.007, 1)` |
| Exp. slow spatial | 1.5% | 370 ms | 510 ms | same list as default spatial |
| Std. fast / default / slow spatial | 0.15% | 192 / 272 / 416 ms | 150 / 210 / 320 ms | `linear(0, 0.062, 0.197, 0.352, 0.5, 0.628, 0.732, 0.813, 0.873, 0.917, 0.947, 0.968, 0.982, 0.991, 1)` |
| Fast / default / slow effects | 0% | none | 120 / 190 / 270 ms | `linear(0, 0.103, 0.296, 0.484, 0.638, 0.754, 0.836, 0.893, 0.931, 0.956, 0.972, 0.982, 0.989, 0.993, 1)` |

So only **fast spatial** bounces visibly.

### 1c. React Native `Animated.spring` (calculated)

Compose: damping coefficient c = 2 x ratio x sqrt(stiffness), mass 1 [animation-core SpringSimulation.kt]. React Native's SpringAnimation.js uses the same formula in seconds, so the stiffness carries over unchanged.

| Spring | stiffness | damping | mass |
|---|---|---|---|
| Exp. fast spatial | 800 | 33.94 | 1 |
| Exp. default spatial | 380 | 31.19 | 1 |
| Exp. slow spatial | 200 | 22.63 | 1 |
| Std. fast / default / slow spatial | 1400 / 700 / 300 | 67.35 / 47.62 / 31.18 | 1 |
| Fast / default / slow effects | 3800 / 1600 / 800 | 123.29 / 80 / 56.57 | 1 |

### 1d. Older curves and durations, still used in places [MotionTokens.kt]

| Curve | cubic-bezier | | Duration | ms |
|---|---|---|---|---|
| Emphasized (code), standard | 0.2, 0, 0, 1 | | Short 1-4 | 50, 100, 150, 200 |
| Emphasized decelerate | 0.05, 0.7, 0.1, 1 | | Medium 1-4 | 250, 300, 350, 400 |
| Emphasized accelerate | 0.3, 0, 0.8, 0.15 | | Long 1-4 | 450, 500, 550, 600 |
| Standard decelerate | 0, 0, 0, 1 | | Extra long 1-4 | 700, 800, 900, 1000 |
| Standard accelerate | 0.3, 0, 1, 1 | | | |

SITE calls easing, duration and path tokens "legacy".

### 1e. Which spring each component uses

| Component | Movement, size, shape | Color, opacity | File |
|---|---|---|---|
| Button, IconButton: corners on press | **Default effects** (1 / 1600), on purpose: "to prevent any bounce" | none | Button.kt, IconButton.kt |
| SplitButton: corners | Default effects | | SplitButton.kt |
| ToggleButton: corners, border width | Fast spatial | Border color: default effects | ToggleButton.kt |
| ButtonGroup: width on press | Fast spatial | | ButtonGroup.kt |
| List item: corners, elevation | Fast spatial | Default effects | ListItem.kt |
| Menu: open and close (scale 0.8 to 1), corners | Fast spatial | Fast effects (alpha 0 to 1) | Menu.kt |
| Switch thumb, radio dot | Fast spatial | Radio color: default effects | Switch.kt, RadioButton.kt |
| Chip: corners, icon width | Fast spatial | Fade: default or slow effects in, fast effects out | Chip.kt |
| Navigation item: indicator, icon position | Default spatial | Default effects | NavigationItem.kt |
| Wide rail: width | Default spatial; modal rail fast spatial | | WideNavigationRail.kt |
| Tab indicator | Default spatial | Default effects in, fast effects out | TabRow.kt, Tab.kt |
| Bottom sheet: show, drag settle | Default spatial | Scrim: default effects | BottomSheet.kt, ModalBottomSheet.kt |
| Bottom sheet: hide | **Fast effects** (no bounce) | | BottomSheet.kt |
| Search: open / close, full screen | Slow spatial / default spatial | | SearchBar.kt |
| Search: contained | Fast spatial both ways | | SearchBar.kt |
| Search: docked with gap | Default spatial / fast spatial | | SearchBar.kt |
| FAB menu: item width, FAB morph | Fast spatial | Item alpha: fast effects | FloatingActionButtonMenu.kt |
| FAB menu: items one after another | Slow effects (1 / 800) runs through the item number | | FloatingActionButtonMenu.kt |
| FAB show / hide (scale from 0.2) | Fast spatial | Fast effects | FloatingActionButton.kt |
| Floating toolbar: expand, collapse | Fast spatial | Snap after scroll: default effects | FloatingToolbar.kt |
| Snackbar: scale 0.8 to 1 | Fast spatial | Fast effects | SnackbarHost.kt |
| Tooltip: scale 0.8 to 1 | Fast spatial | Fast effects | Tooltip.kt |
| Checkbox | Default spatial | Fast / default effects | Checkbox.kt |

WEB differs: buttons morph with the bouncy fast spatial curve (350 ms, 0.42, 1.67, 0.21, 0.9), while navigation bar, rail and toolbar use a plain 200 ms cubic-bezier(0.2, 0, 0, 1), the switch 75 ms cubic-bezier(0.4, 0, 0.2, 1), the tab line 250 ms emphasized. WEB lists, cards and chips have no transition of the shape at all.

## 2. Shape scale [ShapeTokens.kt, Shapes.kt]

| Step | Radius | Name in WEB |
|---|---|---|
| None | 0 | none |
| Extra small | 4 | xs |
| Small | 8 | sm |
| Medium | 12 | md |
| Large | 16 | lg |
| Large increased | 20 | lg-increased |
| Extra large | 28 | xl |
| Extra large increased | 32 | xl-increased |
| Extra extra large | 48 | xxl |
| Full | half of the height | full (`50cqmin`) |

There are also one-sided versions: extra small top (4), large top / start / end (16), extra large top (28).
MaterialShapes (experimental): 35 shapes for morphing. Circle, Square, Slanted, Arch, Fan, Arrow, SemiCircle, Oval, Pill, Triangle, Diamond, ClamShell, Pentagon, Gem, Sunny, VerySunny, Cookie4/6/7/9/12Sided, Ghostish, Clover4Leaf, Clover8Leaf, Burst, SoftBurst, Boom, SoftBoom, Flower, Puffy, PuffyDiamond, PixelCircle, PixelTriangle, Bun, Heart.

## 3. States, elevation, spacing

| State layer (color = content color) | Opacity | Source |
|---|---|---|
| Hover | 0.08 | StateLayerTokens.kt |
| Focus | 0.10 | |
| Pressed | 0.10 | |
| Dragged | 0.16 | |
| Disabled content | 0.38 | |
| Disabled container | 0.10 for buttons and icon buttons; 0.12 for chips, switch track, slider track | component token files |
| Scrim | 0.32 of `scrim` | ScrimTokens.kt |

Focus ring, new and optional in 1.5.0 [Ripple.kt]: outer line 2 wide at inset 0, inner line 3 wide at inset 1. The default is still the opacity layer.
WEB ripple: press grows 450 ms cubic-bezier(0.2, 0, 0, 1), opacity in 100 ms, out 375 ms, hover 15 ms, all linear.

| Elevation level | 0 | 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|---|
| dp [ElevationTokens.kt] | 0 | 1 | 3 | 6 | 8 | 12 |

Spacing scale [MeasurementTokens.kt, only in MAIN]: 0, 2, 4, 6, 8, 10, 12, 14, 16, 20, 24, 32, 36, 40, 48, 56, 64, 72.

## 4. Buttons [Button.kt, ToggleButton.kt, Button{XSmall..XLarge}Tokens.kt]

| | XS | S (default) | M | L | XL |
|---|---|---|---|---|---|
| Height | 32 | 40 | 56 | 96 | 136 |
| Padding left / right | 12 | 16 | 24 | 48 | 64 |
| Padding top / bottom | 6 | 10 (old 8) | 16 | 32 | 48 |
| Icon | 20 | 20 (`Button` default is still 18) | 24 | 32 | 40 |
| Gap icon to text | 4 | 8 | 8 | 12 | 16 |
| Text style | label large 14/20 | label large 14/20 | title medium 16/24 | headline small 24/32 | headline large 32/40 |
| Radius round | full | full | full | full | full |
| Radius square | 12 | 12 | 16 | 28 | 28 |
| Radius **pressed** (both) | 8 | 8 | 12 | 16 | 16 |
| Radius **selected**, round button | 12 | 12 | 16 | 28 | 28 |
| Radius selected, square button | full | full | full | full | full |
| Outline width | 1 | 1 | 1 | 2 | 3 |

Minimum width 58. Minimum height 36 with a mouse, only when the flag for precise pointers is on (off by default). Touch target 48 for XS and S (SITE).
The plain `Button` without sizes still has 24 left / right (`ContentPadding`, BaselineButtonTokens); SITE says 24 is no longer recommended.

| Kind | Container | Text and icon | Toggle: not selected | Toggle: selected | Elevation rest / hover / press |
|---|---|---|---|---|---|
| Filled | primary | onPrimary | surfaceContainer / onSurfaceVariant | primary / onPrimary | 0 / 1 / 0 |
| Tonal | secondaryContainer | onSecondaryContainer | the same | secondary / onSecondary | 0 / 1 / 0 |
| Outlined | none, line outlineVariant | onSurfaceVariant | the same | inverseSurface / inverseOnSurface | 0 |
| Elevated | surfaceContainerLow | primary | the same | primary / onPrimary | 1 / 3 / 1 |
| Text | none | primary | | | 0 |

Disabled: container onSurface 0.10, text onSurfaceVariant 0.38, icon onSurface 0.38.
Spring: plain button default effects; toggle button fast spatial (section 1e).

## 5. Icon buttons [IconButton.kt, IconButton{XSmall..XLarge}Tokens.kt]

| | XS | S (default) | M | L | XL |
|---|---|---|---|---|---|
| Height | 32 | 40 | 56 | 96 | 136 |
| Icon | 20 | 24 | 24 | 32 | 40 |
| Side padding narrow | 4 | 4 | 12 | 16 | 32 |
| Side padding normal | 6 | 8 | 16 | 32 | 48 |
| Side padding wide | 10 | 14 | 24 | 48 | 72 |
| Width narrow / normal / wide (calculated) | 28/32/40 | 32/40/52 | 48/56/72 | 64/96/128 | 104/136/184 |
| Outline width | 1 | 1 | 1 | 2 | 3 |

Radii at rest, pressed and selected: the same as buttons of that size.

| Kind | Container / icon | Not selected | Selected |
|---|---|---|---|
| Filled | primary / onPrimary | surfaceContainer / onSurfaceVariant | primary / onPrimary |
| Tonal | secondaryContainer / onSecondaryContainer | the same | secondary / onSecondary |
| Outlined | line outlineVariant / onSurfaceVariant | the same | inverseSurface / inverseOnSurface |
| Standard | none / onSurfaceVariant | the same | none / primary |

## 6. Button groups [ButtonGroup.kt, StandardButtonGroupSmallTokens.kt, ConnectedButtonGroupSmallTokens.kt]

| | XS | S | M | L | XL | Source |
|---|---|---|---|---|---|---|
| Standard: gap | 18 | 12 | 8 | 8 | 8 | S in code, the rest SITE and WEB |
| Connected: gap | 2 | 2 | 2 | 2 | 2 | code, SITE |
| Connected: inner radius | 4 | 8 | 8 | 16 | 20 | S in code, the rest SITE |

| | Value |
|---|---|
| Standard, pressed button | grows by **15%** of its width; the neighbors give up that width; spring fast spatial |
| Connected, outer corners | full |
| Connected, inner corners at rest / pressed | 8 / 4 (size S) |
| Connected, selected button | **all corners full** |
| Colors | those of the toggle button kind used |

Connected groups do not change width on press, only shape. Minimum target 48 wide and high.

## 7. Split button [SplitButton.kt, SplitButton{XSmall..XLarge}Tokens.kt]

| | XS | S | M | L | XL |
|---|---|---|---|---|---|
| Height | 32 | 40 | 56 | 96 | 136 |
| Gap between the halves | 2 | 2 | 2 | 2 | 2 |
| Outer radius | full | full | full | full | full |
| Inner radius at rest | 4 | 4 | 4 | 8 | 12 |
| Inner radius hover and pressed | 8 | 12 | 12 | 20 | 20 |
| Left half: padding left / right | 12 / 10 | 16 / 12 | 24 / 24 | 48 / 48 | 64 / 64 |
| Right half: padding left / right | 13 / 13 | 13 / 13 | 15 / 15 | 29 / 29 | 43 / 43 |
| Arrow icon | 22 | 22 | 26 | 38 | 50 |
| Arrow offset when closed (SITE) | -1 | -1 | -2 | -3 | -6 |

Right half while open: circle (inner radius 50%), extra state layer 0.10. Each half at least 48 wide. Menu 4 away (SITE). Arrow turns 180 degrees, WEB: 200 ms cubic-bezier(0.2, 0, 0, 1).

## 8. Lists [ListItem.kt, ListItemDefaults.kt, ListTokens.kt, ReorderListTokens.kt]

| | Value |
|---|---|
| Height with 1 / 2 / 3 lines | 56 / 72 / 88 |
| Padding left, right | 16 |
| Padding top, bottom | 10 (12 with the mouse flag) |
| Gap picture, text, right side | 12 (old list 16) |
| Icon | 20 (old list 24) |
| Avatar | 40, full |
| Picture | 56 x 56, radius 8 |
| Video | 100 x 56 small, 114 x 64 large, radius 8 |
| Text | body large 16/24 onSurface |
| Second line | body medium 14/20 onSurfaceVariant |
| Line above, text at the right | label small 11/16 onSurfaceVariant |
| From 88 high | content is aligned to the top |

**Segmented list** (`SegmentedListItem`)

| | Value |
|---|---|
| Gap between items | **2** |
| Outer corners of first and last item | 16 |
| All other corners | 4 |
| Only one item | 16 on all corners |
| Item color | `surface` (so the page behind must be darker, for example surfaceContainer) |

| State | Radius | Container | Content |
|---|---|---|---|
| Rest | 4 | surface | onSurface |
| Hover | 12 | + 0.08 | |
| Focus | 16 | + 0.10 | |
| Pressed | 16 | + 0.10 | |
| Selected | 16 | secondaryContainer | onSecondaryContainer |
| Dragged | 16, elevation 8 | tertiaryContainer | onTertiaryContainer |

If several states are true, the order is pressed, dragged, selected, focused, hovered. Springs: corners fast spatial, colors default effects.
Expandable item: round trailing icon area, surface when closed, surfaceContainer when open [ExpandedListTokens.kt].

## 9. Slider [Slider.kt, SliderTokens.kt; sizes S to XL: SITE and WEB _slider-tokens.scss]

| | XS (default) | S | M | L | XL |
|---|---|---|---|---|---|
| Track height | 16 | 24 | 40 | 56 | 96 |
| Track outer radius | 8 | 8 | 12 | 16 | 28 |
| Handle height | 44 | 44 | 52 | 68 | 108 |
| Icon inside the track | none | none | 24 | 24 | 32 |

| | Value |
|---|---|
| Handle width at rest / pressed or focused | **4 / 2** |
| Gap between handle and track, each side | **6** |
| Track radius next to the handle | 2 |
| Stop dot | 4 wide. Compose draws it **primary** on the inactive track and secondaryContainer on the active one; its center is one track radius (8) from the end. The tokens and WEB say onSecondaryContainer and onPrimary |
| Active track, handle | primary |
| Inactive track | secondaryContainer |
| Value label | inverseSurface / inverseOnSurface, label large, 12 above the handle; SITE 48 x 44 |
| Disabled | onSurface 0.38; inactive track onSurface 0.12 |

Compose has no size parameter: the XS numbers are the defaults, the others are set by hand. MDC has the sizes built in (SITE). In Compose the handle width jumps without an animation; WEB takes 100 ms cubic-bezier(0.2, 0, 0, 1).

## 10. Navigation

**Flexible navigation bar** [ShortNavigationBar.kt, NavigationBarTokens.kt, NavigationBarVerticalItemTokens.kt, NavigationBarHorizontalItemTokens.kt]

| | Icon above text | Icon beside text (medium windows) |
|---|---|---|
| Bar height | **64** (old bar 80) | 64 |
| Indicator | 56 x 32, full | 40 high, 16 left and right, full |
| Gap icon to text | 4 | 4 |
| Padding top, bottom | 6 | |
| Text | label medium 12/16 | label medium |
| Icon | 24 | 24 |

Colors: bar surfaceContainer, level 2 token; indicator secondaryContainer; active icon onSecondaryContainer; active text **secondary** (above) or onSecondaryContainer (beside, WEB); inactive onSurfaceVariant.
Floating navigation bar item (MAIN only): indicator 56 high, at least 72 wide, padding 16 (icon above) or 20 (beside), 4 top and bottom, gap 0 or 4.

**Wide navigation rail** [WideNavigationRail.kt, NavigationRail*Tokens.kt]

| | Collapsed | Expanded |
|---|---|---|
| Width | **96** (narrow version 80) | **220 to 360** |
| Padding top | 44 | 44 |
| Indicator | 56 x 32, full | 56 high, 16 left and right, full, as wide as its content |
| Text | label medium 12/16 | label large 14/20 |
| Gap icon to text | 4 | 8 |
| Item height | 64 (short 56) | 56 |
| Gap between items | 4 | 0 (animated) |
| Side padding of the items | 20 | 20 |
| Below the header (menu button, FAB) | at least 40 | 40 |
| Icon | 24 | 24 |
| Color | surface, level 0 | surface; modal surfaceContainer, radius 16, level 2 |

Item colors as in the navigation bar. Springs: default spatial for width and indicator.

**Tabs** [PrimaryNavigationTabTokens.kt, SecondaryNavigationTabTokens.kt]: height 48 (64 with icon), title small 14/20. Line 3 high with radius 3 (primary) or 2 high (secondary), color primary. Active text primary, or onSurface in secondary tabs.

## 11. Loading and progress

**Loading indicator** (experimental) [LoadingIndicator.kt, LoadingIndicatorTokens.kt]

| | Value |
|---|---|
| Container / shape | 48 / 38, container full. Allowed sizes 24 to 240, same ratio (SITE) |
| Colors, plain | shape primary, no container |
| Colors, contained | shape onPrimaryContainer, container primaryContainer |
| Shapes in order | SoftBurst, Cookie9Sided, Pentagon, Pill, Sunny, Cookie4Sided, Oval |
| New shape every | **650 ms** (7 shapes = 4.55 s, calculated) |
| Morph spring | damping 0.6, stiffness 200, written in the code, not a token |
| Turning | 360 degrees in **4666 ms** linear, plus 90 degrees with every new shape |

SITE: for waits under five seconds.

**Progress** [ProgressIndicator.kt, WavyProgressIndicator.kt, LinearProgressIndicatorTokens.kt, CircularProgressIndicatorTokens.kt]

| | Line | Circle |
|---|---|---|
| Thickness line and track | 4 / 4 | 4 / 4 |
| Gap between line and track | 4 | 4 |
| Stop dot at the end | 4 | none |
| Wave height (amplitude) | 3 | 1.6 |
| Wave length | 40; unknown progress 20 | 15 |
| Size flat / wavy | 4 / 10 high; default width 240 | 40 / 48 |
| Wave speed | one wave length per second | the same |
| Wave is flat when progress is | up to 10%, and from 95% | the same |
| Wave grows / flattens | 500 ms (0.2, 0, 0, 1) / 500 ms (0.3, 0, 0.8, 0.15) | the same |
| Progress moves to a new value | 500 ms linear (`ProgressAnimationSpec`) | the same |
| Colors | primary, track secondaryContainer | the same |
| Unknown progress, flat | 1750 ms cycle | 6000 ms cycle, arc 10% to 87%, 1080 degrees |

## 12. FAB, FAB menu, floating toolbar

| FAB [FabBaseline, FabSmall, FabMedium, FabLargeTokens.kt] | Small (old) | Normal | Medium | Large |
|---|---|---|---|---|
| Size | 40 | 56 | 80 | 96 |
| Radius | 12 | 16 | 20 | 28 |
| Icon | 24 | 24 | 28 | 36 (1.5.0: 32) |

| FAB with text [FloatingActionButton.kt, ExtendedFab*Tokens.kt] | Small | Medium | Large |
|---|---|---|---|
| Height | 56 | 80 | 96 |
| Radius | 16 | 20 | 28 |
| Padding left, right | 16 | 26 | 28 |
| Gap | 8 | 12 (1.5.0: 16) | 16 (1.5.0: 20) |
| Text | title medium in code (token says label large) | title large | headline small |

Color primaryContainer / onPrimaryContainer. Elevation 6, hover 8.

| FAB menu [FloatingActionButtonMenu.kt, FabMenuBaselineTokens.kt] | Value |
|---|---|
| Item height, padding, gap icon to text | 56, 24, 8 |
| Item radius, icon, text | full, 24, title medium |
| Gap between items / above the close button | 4 / 8 |
| Close button | 56, radius 28, icon 20 |
| FAB to close button | size 56, 80 or 96 to 56; radius 16, 20 or 28 to 28; icon 24, 28 or 36 to 20 |
| Colors | item primaryContainer; close button goes from primaryContainer to primary |
| Margin | 16 right and bottom |

| Floating toolbar [FloatingToolbar.kt, FloatingToolbarTokens.kt] | Value |
|---|---|
| Height (or width when vertical) | 64, full |
| Padding inside / gap between items | 8 / 4 |
| Distance to the screen edge | 16 horizontal, 24 vertical token (code uses 16 for both) |
| FAB beside it | gap 8; 56 while the bar is open, grows to 80 when the bar closes |
| Hides after scrolling | 40 |
| Standard | surfaceContainer / onSurfaceVariant; selected secondaryContainer / onSecondaryContainer |
| Vibrant | primaryContainer / onPrimaryContainer; selected surfaceContainer / onSurface |
| FAB color | secondaryContainer (standard), tertiaryContainer (vibrant) |
| Elevation | Code: 0 alone; with a FAB 1 while open, 0 when closed. Token and WEB: level 3 (6) |

Docked toolbar: 64 high, radius 0, padding 16, gap 4 to 32 [DockedToolbarTokens.kt].

## 13. Sheets, dialogs, menus

| Bottom sheet [SheetDefaults.kt, BottomSheet.kt, SheetBottomTokens.kt] | Value |
|---|---|
| Top corners | 28 |
| Color | surfaceContainerLow, level 1, no shadow |
| Handle | 32 x 4, onSurfaceVariant; 22 above and below (SITE: 16) |
| Widest | 640 |
| Free space at the top (SITE) | 72; from 640 wide 56, also at the sides |
| Peek height | 56 |
| Closes by drag after / by speed over | 56 / 125 per second |
| Behind it | scrim 0.32 |
| Open: default spatial. Close: fast effects | |

Dialog [DialogTokens.kt]: radius 28, surfaceContainerHigh, headline small, body medium, level 3.

| Menu | Expressive [SegmentedMenuTokens.kt, StandardMenuTokens.kt, Menu.kt] | Old [MenuTokens.kt] |
|---|---|---|
| Outer radius | 16 | 4 |
| Group radius / gap between groups | 8 / 2 | none |
| Item height | at least 44 | 48 |
| Item radius | 4; first and last 12 outside, 4 inside; **selected 12** | 0 |
| Item inset | 4 left and right | 0 |
| Item padding | 12 all around in code (mouse flag: 16 left, 10 right); token 16 | 12 left and right |
| Gap icon to text | 8 in code (mouse flag 12); token 12 | the same |
| Icon | 20 | 24 (SITE) |
| Width | 112 to 280 | 112 to 280 |
| Text | body large; second line body medium; right side label small | |
| Color | surfaceContainerLow | surfaceContainer |
| Selected | **tertiaryContainer** / onTertiaryContainer | |
| Vibrant | tertiaryContainer; selected tertiary / onTertiary | |
| Elevation | 3 | 3 |

Motion: scale 0.8 to 1 from the corner of the button, fast spatial; alpha fast effects.

## 14. Search and top app bar [SearchBar.kt, SearchBarTokens.kt, SearchViewTokens.kt, AppBar.kt, AppBar*Tokens.kt]

| Search | Value |
|---|---|
| Height, radius | 56, full |
| Color | surfaceContainerHigh; inside an app bar surfaceContainer, after scrolling surfaceContainerHighest |
| Width | 360 to 720 |
| Text | body large 16/24, placeholder onSurfaceVariant |
| Icon / avatar | 24 / 30 |
| Side margin, contained: closed / open | 24 / 12 |
| Results, docked | radius 12, gap to the bar 2, background surfaceContainerLow |
| Results, height docked | 240 up to 2/3 of the screen; with gap up to 1/2 |
| Old view with divider | docked radius 28, full screen header 72 |
| In an app bar | 8 left and right, 4 top and bottom |

| Top app bar | Height | With subtitle | Title | Subtitle |
|---|---|---|---|---|
| Small | 64 | 64 | title large 22/28 | label medium |
| Medium flexible | 112 | 136 | headline medium 28/36 | label large |
| Large flexible | 120 | 152 | display small 36/44 | title medium |

Color surface, after scrolling surfaceContainer (default effects). Icons 24, side padding 4, title inset 16 (calculated in code), avatar 32.

## 15. Small controls and surfaces

| Component | Values | File |
|---|---|---|
| Switch | Track 52 x 32, line 2. Thumb off 16, on 24, **pressed 28**, icon 16. On: primary / onPrimary. Off: surfaceContainerHighest, line and thumb outline | SwitchTokens.kt |
| Checkbox | 18, radius 2, line 2, press area 40 | CheckboxTokens.kt |
| Radio | 20, press area 40 | RadioButtonTokens.kt |
| Chip, expressive | Height 32. Radius rest **12**, pressed **8**, selected **full**. Label large, icon 18, avatar 24, line 1 outlineVariant. Selected secondaryContainer, no line. Filter padding 16, input 12, gap 4 | ChipsTokens.kt |
| Chip, old | Height 32, radius 8 | FilterChipTokens.kt |
| Card | Radius 12. Filled surfaceContainerHighest, level 0. Elevated surfaceContainerLow, level 1. Outlined surface, line 1 outlineVariant | *CardTokens.kt |
| Snackbar | Radius 4, 48 high (two lines 68), inverseSurface, body medium, action inversePrimary, level 3 | SnackbarTokens.kt |
| Tooltip | Radius 4, inverseSurface, body small, padding 8 x 4, 24 to 56 high, up to 320 wide, 4 away | PlainTooltipTokens.kt |
| Badge | Dot 6, with number 16, error / onError, label small | BadgeTokens.kt |
| Text field, filled | Top corners 4, surfaceContainerHighest, line 1, focused 2 primary, body large | FilledTextFieldTokens.kt |
| Divider | 1, outlineVariant | DividerTokens.kt |

## 16. Where stable 1.5.0 differs from MAIN

All token files that exist under the same name in both were compared by script, and icon button sizes by eye. Only these differ. Not compared: files that are new or renamed in MAIN (toolbar colors, new FAB color files).

| Token | 1.5.0 | MAIN |
|---|---|---|
| Large FAB icon | 32 | 36 |
| FAB with text, gap medium / large | 16 / 20 | 12 / 16 |
| Slider stop dot: distance token / color tokens | 6 / secondaryContainer | 4 / onSecondaryContainer and onPrimary (Compose does not draw with these) |
| Switch icon while pressed, hovered, focused | onPrimaryContainer | primary |
| Extra small button, padding and gap tokens | 16 and 8, but the code already uses 12 and 4 | 12 and 4 |
| Elevated toggle button, icon when not selected | onPrimary | primary |
| ExtendedFabPrimaryTokens | primaryContainer | primary; the old values moved to ExtendedFabPrimaryContainerTokens |
| Tonal button disabled, container opacity | 0.12 | 0.10 |
| Outlined text field, focused line | 2 | 3 |
| Text button icon | onSurfaceVariant | primary |
| Disabled button icon | onSurfaceVariant | onSurface |
| Letter spacing: body medium / title medium / display large | 0.2 / 0.2 / -0.2 | 0.25 / 0.15 / -0.25 |
| Letter spacing: body large emphasized / display large emphasized | 0.15 / 0 | 0.5 / -0.25 |
| Emphasized text styles | in the default theme and whenever only normal styles are passed: copies of the normal styles, so no extra weight | real emphasized weights (since 1.6.0-alpha03) |
| Selected radius tokens of buttons | names "Round" and "Square" were swapped; what you see is the same | corrected |

## 17. Type scale [TypeScaleTokens.kt, MAIN; font: SansSerif, variable font named in the tokens: Roboto Flex]

| Style | Size / line | Letter spacing | Weight | Emphasized weight |
|---|---|---|---|---|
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

Emphasized styles change **only the weight** (400 to 500, and 500 to 700).

## 18. Color roles [ColorLightTokens.kt, ColorDarkTokens.kt v0_210; colors PaletteTokens.kt 41.1.19]

N = neutral, NV = neutral variant, P / S / T = primary, secondary, tertiary, E = error. The hex values are Google's default purple palette; only the tone numbers matter for another brand color.

| Role | Light | Dark |
|---|---|---|
| primary | P40 #6750A4 | P80 #D0BCFF |
| onPrimary | P100 #FFFFFF | P20 #381E72 |
| primaryContainer | P90 #EADDFF | P30 #4F378B |
| onPrimaryContainer | P10 #21005D | P90 #EADDFF |
| inversePrimary | P80 #D0BCFF | P40 #6750A4 |
| secondary | S40 #625B71 | S80 #CCC2DC |
| onSecondary | S100 #FFFFFF | S20 #332D41 |
| secondaryContainer | S90 #E8DEF8 | S30 #4A4458 |
| onSecondaryContainer | S10 #1D192B | S90 #E8DEF8 |
| tertiary | T40 #7D5260 | T80 #EFB8C8 |
| onTertiary | T100 #FFFFFF | T20 #492532 |
| tertiaryContainer | T90 #FFD8E4 | T30 #633B48 |
| onTertiaryContainer | T10 #31111D | T90 #FFD8E4 |
| error | E40 #B3261E | E80 #F2B8B5 |
| onError | E100 #FFFFFF | E20 #601410 |
| errorContainer | E90 #F9DEDC | E30 #8C1D18 |
| onErrorContainer | E10 #410E0B | E90 #F9DEDC |
| background | N98 #FEF7FF | N6 #141218 |
| onBackground | N10 #1D1B20 | N90 #E6E0E9 |
| surface | N98 #FEF7FF | N6 #141218 |
| onSurface | N10 #1D1B20 | N90 #E6E0E9 |
| surfaceVariant | NV90 #E7E0EC | NV30 #49454F |
| onSurfaceVariant | NV30 #49454F | NV80 #CAC4D0 |
| surfaceDim | N87 #DED8E1 | N6 #141218 |
| surfaceBright | N98 #FEF7FF | N24 #3B383E |
| surfaceContainerLowest | N100 #FFFFFF | N4 #0F0D13 |
| surfaceContainerLow | N96 #F7F2FA | N10 #1D1B20 |
| surfaceContainer | N94 #F3EDF7 | N12 #211F26 |
| surfaceContainerHigh | N92 #ECE6F0 | N17 #2B2930 |
| surfaceContainerHighest | N90 #E6E0E9 | N22 #36343B |
| inverseSurface | N20 #322F35 | N90 #E6E0E9 |
| inverseOnSurface | N95 #F5EFF7 | N20 #322F35 |
| outline | NV50 #79747E | NV60 #938F99 |
| outlineVariant | NV80 #CAC4D0 | NV30 #49454F |
| scrim | N0 #000000 | N0 #000000 |

The four "fixed" roles per color are the same in light and dark: fixed 90, fixedDim 80, onFixed 10, onFixedVariant 30.
**Expressive light scheme** (`expressiveLightColorScheme`, ColorScheme.kt): the same, but onPrimaryContainer, onSecondaryContainer, onTertiaryContainer and onErrorContainer use tone **30** where the normal scheme uses 10. There is no expressive dark scheme in the file.

## 19. Not published or not checked

| Topic | State |
|---|---|
| linear() for springs | One published (1a), the rest calculated here |
| Slider sizes S to XL in Compose | Only in SITE, WEB and MDC |
| Connected group inner radius other than S in Compose | Only in SITE |
| Exact outline of each MaterialShape | In MaterialShapes.kt as code (points and rounding), not copied here |
| Date and time pickers, carousel, side sheet | Not part of this list |
| MDC default styles in XML | Not read, only the docs |
