# Graph Report - grabmux  (2026-12-22)

## Corpus Check
- Corpus is ~18,924 words - fits in a single context window. You may not need a graph.

## Summary
- 537 nodes · 1124 edges · 23 communities (22 shown, 1 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 18 edges (avg confidence: 0.88)
- Token cost: 18,598 input · 0 output

## Community Hubs (Navigation)
- Video Download Pipeline
- Database and Test Setup
- Engine Fetching and Storage
- Backend Request Handling
- TypeScript Settings
- Download Progress
- Product Rules and Stack
- Window and App Security
- Quality Choices
- Page API and Window Tests
- GitHub Checks
- Package Details
- Development Packages
- npm Scripts
- Installer Settings
- Video Link Checking
- Lint Settings
- Runtime Packages
- App Page
- Vite Build Settings
- Test Download Launcher
- Formatting Settings
- TypeScript Projects

## God Nodes (most connected - your core abstractions)
1. `vitest` - 25 edges
2. `Backend` - 25 edges
3. `EngineStore` - 16 edges
4. `JobLog` - 16 edges
5. `ProgressTracker` - 16 edges
6. `compilerOptions` - 16 edges
7. `scripts` - 15 edges
8. `runProgram()` - 14 edges
9. `listQualities()` - 14 edges
10. `Fixed technology stack` - 14 edges

## Surprising Connections (you probably didn't know these)
- `InstalledEngine` --inherits--> `EngineRecord`  [EXTRACTED]
  scripts/engines.ts → src/main/engines/record.ts
- `tryDownload()` --calls--> `downloadSettings()`  [EXTRACTED]
  scripts/try-download.ts → src/main/video/download-settings.ts
- `tryDownload()` --calls--> `listQualities()`  [EXTRACTED]
  scripts/try-download.ts → src/main/video/qualities.ts
- `tryDownload()` --calls--> `checkVideoLink()`  [EXTRACTED]
  scripts/try-download.ts → src/shared/video-link.ts
- `main()` --calls--> `EngineStore`  [EXTRACTED]
  scripts/try-download.ts → src/main/engines/store.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Bundled download engines** — agents_yt_dlp, agents_deno, agents_ffmpeg, readme_engines_setup [EXTRACTED 1.00]
- **Bot check handling policy** — agents_youtube_bot_check, agents_optional_youtube_sign_in, agents_never_claim_bot_check_avoidance, readme_bot_check_limitation [INFERRED 0.85]

## Communities (23 total, 1 thin omitted)

### Community 0 - "Video Download Pipeline"
Cohesion: 0.06
Nodes (51): describe(), main(), loadPrograms(), parseQuality(), tryDownload(), SESSION_FILE, sessionArgs(), sessionProblem() (+43 more)

### Community 1 - "Database and Test Setup"
Cohesion: 0.07
Nodes (30): better-sqlite3, Migration, migrations, migrate(), openDatabase(), DEFAULTS, parseJson(), SettingsStore (+22 more)

### Community 2 - "Engine Fetching and Storage"
Cohesion: 0.09
Nodes (21): assertLgplBuild(), downloadVerified(), EngineSource, InstalledEngine, installEngine(), isInstalled(), run, engines (+13 more)

### Community 3 - "Backend Request Handling"
Cohesion: 0.09
Nodes (25): answerRequest(), ActiveDownload, Backend, BackendOptions, Handlers, connectBackend(), DownloadRun, ReadDetailsRun (+17 more)

### Community 4 - "TypeScript Settings"
Cohesion: 0.05
Nodes (39): compilerOptions, composite, isolatedModules, module, moduleResolution, noEmit, noFallthroughCasesInSwitch, noImplicitOverride (+31 more)

### Community 5 - "Download Progress"
Cohesion: 0.11
Nodes (25): amount, parseJson(), PROGRESS_ARGS, progressSchema, ProgressTracker, stepSchema, Stream, AUDIO_CODECS (+17 more)

### Community 6 - "Product Rules and Stack"
Cohesion: 0.08
Nodes (24): Deno, Electron, electron-builder and electron-updater, FFmpeg and FFprobe (LGPL build), GitHub Actions, Grabmux desktop app, npm run try development command, React with Vite (electron-vite) (+16 more)

### Community 7 - "Window and App Security"
Cohesion: 0.12
Nodes (18): electron, APP_SCHEME, APP_URL, CONTENT_TYPES, registerAppScheme(), resolvePageFile(), serveApp(), askBeforeClosing() (+10 more)

### Community 8 - "Quality Choices"
Cohesion: 0.13
Nodes (15): vitest, AS_MKV, BEST, DownloadSettings, downloadSettings(), AvailableQuality, nearestResolution(), QualityChoice (+7 more)

### Community 9 - "Page API and Window Tests"
Cohesion: 0.13
Nodes (6): @playwright/test@^1.66.1, @playwright/test, Window, GrabmuxApi, launchApp(), projectRoot

### Community 10 - "GitHub Checks"
Cohesion: 0.12
Nodes (16): runs-on, steps, timeout-minutes, jobs, checks, name, on, permissions (+8 more)

### Community 11 - "Package Details"
Cohesion: 0.13
Nodes (14): author, description, eslint@^10.17.0, @types/react-dom@^19.3.0, engines, node, license, main (+6 more)

### Community 12 - "Development Packages"
Cohesion: 0.13
Nodes (15): devDependencies, electron@^45.8.2, electron-builder@^26.18.0, prettier@^3.10.3, @types/better-sqlite3@^9.6.0, @types/node@^24.19.5, @types/react@^19.3.4, typescript@^6.0.3 (+7 more)

### Community 13 - "npm Scripts"
Cohesion: 0.13
Nodes (15): scripts, build, dev, engines, format, format:check, lint, pack (+7 more)

### Community 14 - "Installer Settings"
Cohesion: 0.15
Nodes (12): appId, copyright, directories, output, extraResources, from, to, files (+4 more)

### Community 15 - "Video Link Checking"
Cohesion: 0.22
Nodes (10): accept(), checkVideoLink(), LinkCheck, LinkProblem, MESSAGES, parseUrl(), reject(), SHORT_HOSTS (+2 more)

### Community 16 - "Lint Settings"
Cohesion: 0.22
Nodes (8): @eslint/js@^10.0.1, eslint-plugin-react-hooks@^7.1.1, globals@^17.15.1, typescript-eslint@^8.77.0, @eslint/js, eslint-plugin-react-hooks, globals, typescript-eslint

### Community 17 - "Runtime Packages"
Cohesion: 0.25
Nodes (8): dependencies, better-sqlite3@^13.2.0, react@^19.3.1, react-dom@^19.3.1, zod@^4.6.7, react, react-dom, zod

### Community 18 - "App Page"
Cohesion: 0.32
Nodes (5): Renderer HTML entry page, #root mount element, App(), root, APP_NAME

### Community 19 - "Vite Build Settings"
Cohesion: 0.33
Nodes (5): shared, electron-vite@^6.0.0, @vitejs/plugin-react@^6.4.0, electron-vite, @vitejs/plugin-react

### Community 20 - "Test Download Launcher"
Cohesion: 0.50
Nodes (3): vite@^8.4.5, vite, root

### Community 21 - "Formatting Settings"
Cohesion: 0.50
Nodes (3): printWidth, semi, singleQuote

## Ambiguous Edges - Review These
- `Optional YouTube sign-in` → `What Grabmux leaves out`  [AMBIGUOUS]
  README.md · relation: conceptually_related_to

## Knowledge Gaps
- **14 isolated node(s):** `TypeScript`, `Electron`, `React with Vite (electron-vite)`, `Tailwind CSS and shadcn/ui`, `Zustand` (+9 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 195 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **1 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `vitest` connect `Quality Choices` to `Video Download Pipeline`, `Database and Test Setup`, `Engine Fetching and Storage`, `Backend Request Handling`, `Download Progress`, `Window and App Security`, `Package Details`, `Development Packages`, `Video Link Checking`?**
  _High betweenness centrality (0.111) - this node is a cross-community bridge._
- **What connects `TypeScript`, `Electron`, `React with Vite (electron-vite)` to the rest of the system?**
  _14 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Video Download Pipeline` be split into smaller, more focused modules?**
  _Cohesion score 0.057703081232493 - nodes in this community are weakly interconnected._
- **Why does `zod` connect `Runtime Packages` to `Video Download Pipeline`, `Backend Request Handling`, `Download Progress`, `Quality Choices`, `Package Details`?**
  _High betweenness centrality (0.047) - this node is a cross-community bridge._
- **Should `Database and Test Setup` be split into smaller, more focused modules?**
  _Cohesion score 0.07265306122448979 - nodes in this community are weakly interconnected._
- **Why does `scripts` connect `npm Scripts` to `Package Details`?**
  _High betweenness centrality (0.041) - this node is a cross-community bridge._

### Low-confidence Hints
_AMBIGUOUS edges — the extractor was unsure. Verify before acting on these._

- **What is the exact relationship between `Optional YouTube sign-in` and `What Grabmux leaves out`?**
  _Edge tagged AMBIGUOUS (relation: conceptually_related_to) - confidence is low._