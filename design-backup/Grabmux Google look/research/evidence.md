# Material 3 Expressive: evidence, criticism, accessibility

Checked on 2026-12-28. Covers May 2025 to December 2026. Rules, component numbers, Google's apps and web/desktop are covered by others.

**Ratings.** STRONG = measured and independent of Google. MEDIUM = measured by the maker, or only one study. WEAK = opinion, forum, press, or a self-selected poll.
**How it was read.** [read] = I read the page or paper itself. [tool summary] = a page-reading tool summarised it. [snippet] = only a search result was seen, so check it before quoting it in public. "From memory, not checked" is written where it applies.

## 1. The short answer

- The best supported idea in M3 Expressive is old: make the one main action large, coloured and close to where people already are. Google's own peer-reviewed number is 33% faster to look at the right element and 20% faster to finish the task, not "4 times".
- The preference numbers are Google's own and do not show that an app becomes more useful. Google itself says broken patterns and missing labels made its designs worse.
- No independent controlled study of M3 Expressive was found. No review by Nielsen Norman Group (NN/g) and no test with disabled people by an outside specialist was found either.
- Shape morphing, wavy lines, springs and blur have no evidence that they help anyone do a task. They cost frame time on cheap phones.

## 2. What Google measured

### 2.1 Google Design article, May 2025 [read]
https://design.google/library/expressive-material-design-google-research

| Claim, in Google's words or numbers | Rating | What to know |
| --- | --- | --- |
| "46 separate research studies with hundreds of designs, and more than 18,000 participants", over three years | MEDIUM | No list of the studies, no sample size for each, no statistics. Google's Wear page says "tens of thousands" for the same work |
| Preferred by all ages, "up to 87%" among 18 to 24 | MEDIUM | Best group only. The other ages are in a chart, without numbers in the text |
| "a strong minority of users preferred calmer, less intense versions" | MEDIUM | Goes against Google's own interest, so more believable. Size not given |
| 32% more "subculture", 34% more "modernity", 30% more "rebelliousness" | MEDIUM | Brand image, not usefulness |
| 10 apps, old and new version in random order, eye-tracking glasses: key elements seen "up to four times faster" | MEDIUM | "Up to" is the best case. See 2.2 for the average |
| The larger Send button above the keyboard was seen "four times faster" | MEDIUM | Size, place and colour changed together, so nobody can say which one helped |
| Time to tap key actions "decreased by seconds" | MEDIUM | No figure given |
| People over 45 were as fast as younger ones to see key elements | MEDIUM | Measures looking, not finishing a task. Group sizes not given |
| Easier for "participants with varying movement and visual abilities" | MEDIUM, near WEAK | No number, no group size, no kind of disability named |

### 2.2 The peer-reviewed paper, CHI 2026 [tool summary of the abstract]
Bentley, Schmidt, Sheehan, Gallardo, Wang: "Usability Hasn't Peaked". https://research.google/pubs/usability-hasnt-peaked-exploring-how-expressive-design-overcomes-the-usability-plateau/ (DOI 10.1145/3772318.3790373)

- 48 participants, 10 apps, compared with the previous Material: correct element seen **33% faster**, tasks finished **20% faster**, better ratings. **MEDIUM** (peer reviewed, but the authors work at Google).
- The abstract also names risks that come with the added flexibility.
- The full text could not be opened (ACM and ResearchGate refused). Results per app, age, statistics and limits are therefore **unknown to me**.

### 2.3 Google's page for Wear OS [read]
https://developer.android.com/design/ui/wear/guides/get-started/benefits
- Preference "~100% increase", aesthetics "up to 170% increase" for the more expressive variants. **MEDIUM**, no method given.
- Google says it tested progress indicators for "which made waiting time feel faster" and tested "how big a button can be". It did not publish either result.

### 2.4 What Google says does not work [read, same article]
- A playlist whose list was replaced by album art "helter-skelter": people called it modern and exciting, "usability scores suffered", and it was not recognised as a playlist.
- "Removing text labels from email actions resulted in decreased usability."
- "When basic interaction paradigms are broken, expressive design can lead to poor usability or negative sentiment."
- Results were "impacted by users' lack of familiarity".
- Not everything suits it: a banking app is Google's own example. "No amount of expressive design will beat basic functionality."

### 2.5 How sound is it?
Good: several methods, random order, one part peer reviewed, some failures published. Weak: the maker tests its own product, best cases are in the headline, several changes at once, first impressions instead of weeks of use, no public data. New and bold things also draw the eye by being new. Whether the gain lasts is **not shown**.

## 3. What independent people say

| Who | What | Rating |
| --- | --- | --- |
| NN/g | **No article about M3 Expressive found** in two searches. Its October 2025 article is about Apple's Liquid Glass: text over pictures, crowded small targets, and "Motion for motion's sake is not usability. It's distraction with a side of nausea." https://www.nngroup.com/articles/liquid-glass/ [read in part] | WEAK for M3E, expert opinion on something similar |
| 9to5Google, Dec 2025 | "An absolute success on phones, tablets, and watches", but contradictory in Google's apps, "too cluttered or dense", perhaps too many containers, comical extra-large buttons in Meet and Clock. Works like "Material 3.5". https://9to5google.com/2025/12/27/recap-material-3-expressive/ [tool summary] | WEAK |
| Talk Android, Sept 2025 | Clock: digits jitter because of a variable-width font, "Stopwatch" breaks over two lines, controls need scrolling, bold text makes it worse. Google admitted it. https://www.talkandroid.com/515069-material-redesign-clock-issues/ [tool summary] | WEAK as a study, but concrete faults that can be checked |
| Google Phone app, Aug 2025 | Press reports: broken muscle memory, giant contact names, unwanted swipe to answer. Some people removed the update. Google added a choice of gesture. https://9to5google.com/2025/08/21/google-phone-material-3-expressive-redesign/ and https://techissuestoday.com/google-phone-new-ui-revert [snippet] | WEAK |
| Android Authority polls | First poll: 19.49% said none of the changes felt necessary. Sept 2025: about 90% "okay to great", over 3,000 votes. Oct 2025: two thirds "love" it, 2,209 votes. Against Liquid Glass: 78.7% chose M3E, over 6,500 votes. [snippet, site refused reading] | WEAK, self-selected Android fans |
| Android Auto wavy bar, Sept 2026 | Users split. Some find it easier to see that something plays, others asked how to turn it off. https://www.bgr.com/2256490/android-auto-wavy-audio-line-users-conflicted/ [read] | WEAK |
| Hacker News, May 2025 | Main complaints: less content on the screen, more white space, still unclear what can be tapped, marketing language. "Their case study is mostly just make buttons that people use a lot stand out." One person expects their grandmother with poor sight to gain [snippet]. https://news.ycombinator.com/item?id=43975352 [read in part] | WEAK |
| Accessibility specialists | **No hands-on review found** by blind, low-vision, vestibular or cognitive specialists. Blogs warn that more saturated colours and tonal text can lower contrast. No audit data | No evidence |

### Better or worse?

| Topic | Finding | Rating |
| --- | --- | --- |
| Finding the main action | Better in Google's test | MEDIUM |
| Looks, feeling modern | Better in Google's tests and most polls | MEDIUM |
| Space used | Many complaints about size and padding, and overflow in Clock. **No measurement found** of items per screen | WEAK |
| Readability | Google added "Reduce blur effects" to Android 16 QPR2 (Settings, Accessibility, Color & motion). The press links it to readability complaints. [snippet] https://www.androidauthority.com/google-pixel-how-turn-off-background-blur-android-16-qpr2-3621871 | MEDIUM that the need was real, WEAK on the cause |
| Battery | Complaints during the May 2025 beta came with a security patch, so the design is not proven to be the cause. **No measurement found** | No evidence |
| Speed on cheap phones | **No benchmark of M3E found.** For Wear OS, Google itself says the richer animations mean you should check performance [snippet]. Cost of blur and of animation in general: section 6 | No evidence for M3E itself |
| Motion sickness | **No M3E study or reliable report found.** General risk: 35.4% of US adults aged 40 and over showed balance dysfunction in a 2001 to 2004 survey (a balance test, not a diagnosis, and nothing about screens). https://pubmed.ncbi.nlm.nih.gov/19468085 [snippet] | STRONG for the share, no evidence for the design |

## 4. Independent studies, pattern by pattern

### 4.1 Size and prominence of the main button
- **Parhi, Karlson, Bederson 2006** [read]: 20 people, right thumb, standing. Errors fell as targets grew. No significant difference between 9.6 and 11.5 mm in errors, but 11.5 mm was still significantly faster. Recommended at least **9.2 mm** for single taps and **9.6 mm** for tapping in series. Most comfortable place: the **centre** (5.7 of 7). Least: upper left and lower left (3.7). **STRONG** direction, but small sample, average age 25.7, right-handed, tiny old device. https://dx.doi.org/10.1145/1152215.1152260
- NN/g advises at least 1 cm x 1 cm. [snippet] https://www.nngroup.com/articles/touch-target-size/
- In dp: by definition 1 dp is 1/160 inch, so 48 dp is 7.6 mm on paper (Google's help page says "about 9mm" in practice), 9.2 mm is 58 dp and 11.5 mm is 72 dp (my arithmetic). In this study 7.7 mm had significantly more errors than 11.5 mm. So 48 dp is a floor, and **56 to 72 dp for the one main button is well founded**. Larger was not tested, and Google did not publish where "too big" begins.
- **One** prominent button per screen: supported by Google's test only (MEDIUM). Several big coloured buttons cancel this out (my reasoning, not measured).

### 4.2 Slider or list for 4 to 8 steps
No study was found that tests exactly this: a stepped slider against a tappable list, 4 to 8 settings, on a phone. The nearest are surveys.

| Study | Result | Rating |
| --- | --- | --- |
| MeasuringU: 212 people, 109 on a computer, 103 on a phone [snippet, site refused reading] https://measuringu.com/time-and-preference-numeric-slider-desktop-mobile/ | Sliders took **about 37% longer** than radio buttons. No real difference in data quality. Authors: sliders add little | STRONG for surveys |
| Buskirk 2015: 3,229 answered (884 PC, 1,161 tablet, 1,184 phone) [read] https://doi.org/10.12758/mda.2015.013 | A slider starting left was slowest (134 s against 125 s for radio buttons, that difference **not** significant). More answers missing with middle and right start. Yet **nearly three quarters** of phone and tablet users who got sliders **liked them better**. Conclusion: more weaknesses than strengths on mobile | STRONG for surveys |
| Stanford, Brucks and Levav 2025: 10 experiments, nearly 23,000 people [read, university article] https://www.gsb.stanford.edu/insights/clicks-drags-whips-when-taking-digital-surveys-your-movements-matter | Sliders pull the answer towards the starting point (3.77 against 4.02 on a scale to 8). Time about equal | STRONG for the pull. The first study was on computers |
| NN/g "Slider Design" 2015 [read] https://www.nngroup.com/articles/gui-slider-controls/ | "If picking an exact value is important to the goal of the interface, choose an alternate UI element." The finger hides labels under the slider | WEAK (expert opinion), agrees with the measurements |

**Conclusion.** For 4 to 8 named choices, such as video qualities with file sizes, a list or a group of tap buttons is the safer choice. It shows all values and sizes at once, needs one tap, has no pull from a starting point, and works with TalkBack without extra work. A slider is likeable, and fits only where "about here" is good enough. Thumb reach of sliders against lists: **no evidence found**.

### 4.3 Thumb reach and bottom sheets
- The most comfortable place is the middle (Parhi, above). A 2019 heat-map study of three phones (4.7 to 5.2 inches) found "the lowest area and the upper-left area" outside the natural zone for every thumb length. [snippet] Probably https://rd.springer.com/chapter/10.1007/978-3-030-29387-1_27, link not opened. **MEDIUM**. "Lower is always better" is false: the very bottom edge and corners are hard.
- **Bottom sheets: no controlled comparison** with a full screen or a dialog was found.
- NN/g [read] https://www.nngroup.com/articles/bottom-sheet/ calls better reach "a common (but largely incorrect) rationale", because people hold phones in many ways. Real benefit: the content behind stays visible. Seen problems: sheets that look like pages, Back that does not close them, a handle that is ignored, unclear swipes. Remedy: Back closes the sheet, plus a visible close button. **MEDIUM** (own observations, no numbers).

### 4.4 Undo or confirmation
- **No experiment found** that compares the two directly for everyday actions.
- Getting used to dialogs is well measured. Bravo-Lillo et al.: after repeated dialogs only **14%** at once noticed that the text had changed. Anderson, Vance et al.: brain scans (n=25) and mouse tracking (n=80) show attention falling with repetition. [snippet] https://www.microsoft.com/en-us/research/wp-content/uploads/2016/02/a6_Bravo-Lillo.pdf **STRONG** for habituation, on security warnings.
- NN/g: confirm only what cannot be undone, never routine actions. https://www.nngroup.com/articles/confirmation-dialog/ [snippet] **WEAK**, fits the measurements.
- Undo needs time: a message that vanishes after a few seconds fails slow readers and TalkBack users. Android offers `getRecommendedTimeoutMillis()` for this, also in React Native. https://reactnative.dev/docs/accessibilityinfo [read]

### 4.5 Progress and waiting

| Finding | Rating |
| --- | --- |
| **Harrison, Yeo, Hudson 2010** [read]: ribs moving backwards and slowing down made a bar feel **11%** faster (5.61 s felt like 5 s, 16.75 s felt like 15 s). 16 people, mean age 22, waits of 5 and 15 s only. https://www.chrisharrison.net/index.php/Research/ProgressBars2 | MEDIUM, small and short |
| **Wavy bar: no published measurement of waiting time**, neither from Google nor from others. Harrison's ribs are a different pattern and cannot be used as proof | No evidence |
| Loading animations 2023, 30 people: progress bar with percentage felt longest (5,150 ms) and least interesting. Circular 4,330, spinner 4,310, percentage spinner 4,780. [tool summary, labels in the paper are inconsistent] https://www.mdpi.com/2076-3417/13/2/865 | MEDIUM, small and short waits |
| Skeletons: mixed. Viget 2017: 59% of skeleton users found it quick against 74% with a spinner, estimated wait 2.82 against 2.41 s (39 people each). [snippet] https://viget.com/articles/a-bone-to-pick-with-skeleton-screens Mejtoft 2018: felt faster, but first-time users found the article later. [secondary source only] | MEDIUM, contradictory |

None of these tests a download of minutes, where people look away and come back. For that, percentage, size done and time left are information people act on. That is reasoning and long-standing advice, **not** a measurement found here. Do not choose a pattern because it is said to feel faster.

### 4.6 Haptics
- Typing on glass: brief click-like feedback raised speed and cut errors in several lab studies (Kim and Tan, Ma et al. 2015). Brewster 2007: more text and fewer errors, but on a moving train only corrected errors improved. A York University phone study found **no** significant effect. [snippet] https://www.microsoft.com/en-us/research/publication/haptic-keyclick-feedback-improves-typing-speed-and-reduces-typing-errors-on-a-flat-keyboard/ and https://www.yorku.ca/mack/mhci2013d.html **STRONG but mixed, and about typing only**.
- For sliders, buttons, finished downloads or undo: **no evidence found**.
- Android [read]: "less is more. Too much vibration can be annoying and even numbing to the hands". Prefer clear, short effects over buzzing. Cheap motors mostly buzz (from memory, not checked). https://developer.android.com/develop/ui/views/haptics/haptics-principles

### 4.7 Springs or easing
- **No controlled comparison found**, neither for preference nor for perceived speed. Google published none that I could find.
- web.dev: use bounce "sparingly", it needs 800 to 1,200 ms or becomes "aggressive and unpleasant to the eye". [tool summary] https://web.dev/articles/choosing-the-right-easing **WEAK**. That is long for an app people use for seconds.
- A technical argument remains: a spring can take over the speed of a finger and be interrupted. That fits drags such as closing a sheet. For taps there is no shown benefit.

### 4.8 Grouped list containers
- Menu search, 36 people: boundaries around **meaningful** groups gave the fastest search, and hurt when groups did not match the meaning. [snippet] https://core.ac.uk/download/79520962.pdf **STRONG** for menus, one study.
- Bae and Watson 2014: containers show structure well, alignment only weakly. [snippet] **STRONG** for diagrams.
- NN/g: use space first, borders only where needed. https://www.nngroup.com/articles/common-region/ [snippet] **WEAK**.
- Every row as its own rounded box, as in M3E lists: **no evidence** that it beats one container with dividers. It uses more height and draws more shapes.

### 4.9 Bottom navigation with 3 to 5 items
- NN/g, 179 people [read]: hidden navigation cut finding of content by **more than 20%**, raised difficulty by **21%** against visible navigation. On phones it was used in 57% of cases against 86% when partly visible, and tasks took 15% longer. https://www.nngroup.com/articles/hamburger-menus/ **STRONG** for visible against hidden. Websites, not bottom bars.
- zeebox test: 55% higher weekly use with a tab bar. [snippet] One app, **WEAK**.
- The numbers 3 and 5 themselves: **no study found**. They follow from width: five items on a 360 dp phone get 72 dp each. Keep the labels, because Google's own test showed that removing labels hurts.
- Short bar or floating toolbar instead of a normal bar: no public numbers. 9to5Google found the saved space small.

## 5. Accessibility rules that touch these patterns

### 5.1 WCAG 2.2 [read] https://www.w3.org/TR/WCAG22/

| Rule | Level | Meaning here |
| --- | --- | --- |
| 1.4.1 Use of colour | A | Selected or failed must not be shown by colour alone. A shape change alone is also easy to miss, so add a tick or word |
| 1.4.3 Contrast | AA | 4.5:1 for text, 3:1 for large text. Check every tonal pair, also with colours from the wallpaper |
| 1.4.4 Resize text | AA | 200% without loss. This is where big M3E type and pill buttons break |
| 1.4.11 Non-text contrast | AA | 3:1 for what is needed to recognise a control or graphic: progress against track, slider thumb, outline of an unselected chip |
| 2.2.2 Pause, stop, hide | A | Movement that starts by itself, lasts over 5 s and runs beside other content needs a way to stop it, unless essential. A wave during a long download falls near this rule |
| 2.3.3 Animation from interactions | AAA | Movement caused by a tap can be switched off |
| 2.4.11 Focus not obscured | AA | A floating toolbar, sheet or snackbar must not fully cover the focused item |
| 2.4.13 Focus appearance | AAA | Outline at least as large as a 2 px border, 3:1 change |
| 2.5.7 Dragging | AA | Everything done by dragging also works with single taps: slider, swipe to delete, sheet handle, reordering |
| 2.5.8 Target size (minimum) | AA | 24 x 24 CSS px or enough distance. A slider counts as one target |
| 2.5.5 Target size (enhanced) | AAA | 44 x 44 CSS px |
| 4.1.3 Status messages | AA | "Saved", "Undo" and errors are announced without moving focus |

WCAG is written for web pages. For apps it is applied through EN 301 549.

### 5.2 Android
- At least **48 x 48 dp**, 8 dp or more apart, about 9 mm. https://support.google.com/accessibility/android/answer/7101858 [read]
- "Remove animations" sets the animator scale to 0. Endless spinners can then freeze to a dot, so a still version is needed. [snippet, developer posts]
- Settings to test: largest font and display size, bold text, high-contrast text, remove animations, reduce blur (Android 16 QPR2), TalkBack, Switch Access.

### 5.3 European Accessibility Act, Directive (EU) 2019/882
- From memory, not checked (EUR-Lex returned an empty page): it applies since 28 June 2025 to listed products and services, among them e-commerce, banking, e-books, passenger transport and access to audiovisual media.
- Micro-businesses that provide **services** are exempt: fewer than 10 people and at most 2 million euros turnover or balance sheet. https://www.ccpc.ie/business/enforcement/accessibility/european-accessibility-act-guidelines-for-microenterprises/ [snippet]
- A free app without sale, account or contract is **probably outside**. This is my reading, not legal advice, and no source for this case was found. A lawyer must answer it.
- EN 301 549 V4.1.1, published 2 September 2026, takes over WCAG 2.2 [snippet]. On 23 December 2026 it was still **not cited** under this directive, so following it gives no legal presumption yet. ETSI aims for 22 January 2027. https://usableaccess.io/en-301-549-eaa-citation-status.html [read]
- Sensible target whatever the law says: WCAG 2.2 AA plus 48 dp.

## 6. Cheap phones and Android 10 to 13

**Why it matters.** October 2026: Android 11 10.5%, 12 9.6%, 13 11.8%, 16 25.4%, 17 1%. 43.6% run Android 13 or older. Android 10 was 7.8% in December 2025, no newer figure found. [snippet] https://androidauthority.com/android-distribution-numbers-october-2026-3729798

| Topic | Fact | Rating |
| --- | --- | --- |
| Frame time | Under 16 ms for 60 fps, 11 ms for 90, about 8.3 ms for 120. Over 700 ms is a "frozen frame". https://developer.android.com/topic/performance/vitals/render [read] | STRONG (platform fact) |
| Cheap 120 Hz phones are the hardest | Case on a phone under $100: 85% janky frames at 120 Hz, 15% at 60 Hz with the same code. The spring was right, the drawing was late. Cause: a Skia canvas and its uploads. https://margelo.com/blog/profiling-skia-reanimated-low-end-android (June 2026) [read in part] | MEDIUM, one app |
| Endless animations | Same case: hidden canvases with a running loop cost 17 to 32 ms per frame without any touch | MEDIUM |
| React Native, Moto G8 Plus, release build, 10 moving views | Reanimated 7.25 ms, its CSS animations 5.56, Animated with native driver 5.13, react-native-ease 2.34 ms. With 100 views 11.98, 10.26, 9.93, 3.92. https://expo.dev/blog/the-real-cost-of-react-native-animations-benchmarking-every-approach (April 2026) [read] | MEDIUM, the author made one of the four |
| Debug builds mislead | 50 views: 28.62 ms debug, 11.87 ms release | MEDIUM |
| Blur between windows | "an expensive operation". API only from Android 12, and only on selected devices before 17 QPR2. Can be switched off at runtime, for example in battery saving. Avoid radii over 150 px. Every blurred surface needs a solid second version. https://source.android.com/docs/core/display/window-blurs [read] | STRONG (platform fact), no public cost in ms |
| Shadows | React Native `boxShadow` needs the New Architecture and Android 9 (outer) or 10 (inner). `elevation` works on all. https://reactnative.dev/docs/view-style-props [read] **No measurement of the cost of shadows found** | Fact, cost unknown |

**React Native rules** (Reanimated and React Native documentation, [read])
- Animate only `transform`, `opacity` and colour. Width, height, margin and padding force a new layout on every frame. The native driver of `Animated` cannot animate layout at all. https://docs.swmansion.com/react-native-reanimated/docs/guides/performance and https://reactnative.dev/docs/animations
- So a button that changes its width while pressed, an M3E signature, is among the more expensive effects. The cost of changing corner radius was not found: test it.
- No more than about 100 animated components at once on low-end Android (Reanimated's rule of thumb). Never animate every row of a list.
- The New Architecture can slow animations. Reanimated lists switches such as `ANDROID_SYNCHRONOUSLY_UPDATE_UI_PROPS` (11 to 19% less in the benchmark). They can affect touch on moving views.
- For a single short transition, any library is fine (Expo benchmark). Long loops are the problem, such as a wavy bar in each row of a queue. Best: one straight bar per row and at most one moving element per screen.
- `LayoutAnimation` can animate an opened row cheaply in code, but needs a switch on the old architecture. No current benchmark on Android 10 to 13 found.
- Reduced motion: Reanimated follows the system by default (`ReduceMotion.System`), springs then jump to the end. https://docs.swmansion.com/react-native-reanimated/docs/guides/accessibility Repeats may not start at all, so check that the final still picture makes sense. For `Animated`, `LayoutAnimation`, SVG or canvas loops, ask `AccessibilityInfo.isReduceMotionEnabled()` yourself.
- Measure in a release build, on a real cheap phone, with `adb shell dumpsys gfxinfo`. A screen recording hides jank (Margelo).

## 7. No evidence found, say so plainly

1. Any independent, controlled test of M3 Expressive.
2. That a wavy bar makes waiting feel shorter.
3. That springs are liked better or feel faster than easing.
4. That shape morphing helps understanding or speed.
5. That rows in separate boxes are quicker to read than one plain list.
6. That bottom sheets are quicker or easier to reach than full screens.
7. Stepped slider against list for 4 to 8 settings on a phone.
8. Undo against confirmation, measured directly.
9. Haptics for anything but typing.
10. Battery use, frame time or motion sickness caused by M3 Expressive.
11. Exactly 3 to 5 items in a bottom bar.
12. Whether Google's gains last after weeks of use.

## 8. What to do

### Worth doing for people
- One clearly largest, coloured main action per screen, 56 to 72 dp high, near the content it acts on. (4.1, 2.2)
- 48 dp for every target, 8 dp apart. (4.1, 5.2)
- Words on actions and tabs, never icons alone. (2.4)
- Always visible navigation for the main places. (4.9)
- Groups that follow meaning, with a heading. (4.8)
- A tappable list for quality choices, with size and the current choice marked by more than colour. (4.2)
- Undo for what can be undone, a question only for what cannot, and a long enough time to press Undo. (4.4)
- Back closes sheets, and there is a visible close button. (4.3)
- Percentage, size and time left for long downloads, announced sparingly to TalkBack. (4.5)
- 4.5:1 and 3:1 checked for every colour pair, light, dark and wallpaper colours. (5.1)
- Digits of equal width for numbers that change, so nothing jitters. (3)
- Respect for removed animations, largest text and bold text. (5.2)

### Harmless style (choose by taste, claim no benefit)
- Larger headings, if they do not break at 200% text.
- Rounder corners and other shapes that stand still.
- Stronger tonal colours that pass the contrast check.
- Short press feedback by colour or opacity.
- One brief tick of vibration on success or a slider step, following the system setting.

### Risky, test first
- A slider for quality: only stepped, with tap on the track or plus and minus buttons, the value above the finger, and TalkBack support. Test it against the list.
- Wavy progress: at most one on the screen, still when motion is off, 3:1 against the track.
- Buttons that change width or shape when pressed, and opening rows with layout animation: test on Android 10 to 13 and on a cheap 120 Hz phone.
- Springs that overshoot. Keep them for drags, without bounce for taps.
- Floating toolbar instead of a fixed bar: it can cover content and focus.
- Every row in its own box: count how many rows remain visible on a small phone at large text.
- Moving things people have learned by heart. Change the look first, the places last.

### Do not do
- Swap a known pattern (list, tab bar) for something more exciting. Google measured the damage.
- Remove labels to look cleaner.
- Blur or see-through surfaces behind text, above all on Android 10 to 13.
- Endless animation in every list row, or hidden loops.
- Movement or dragging as the only way to do or notice something.
- Quote "4 times faster", "87%" or "18,000 people" as proof for this app. Those are Google's best cases for other apps.
- Claim that a redesign follows the law because it follows Material.
