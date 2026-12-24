# Grabmux design

Status: the owner chose this design and both themes on 2026-12-24 (GM-064). It replaces the
one of GM-020. The pictures show the real app with sample data. Windows adds its three
buttons at the top right. The video pictures are from NASA.

| Screen             | Light                                    | Dark                                   |
| ------------------ | ---------------------------------------- | -------------------------------------- |
| Start              | [light](pictures/light-start.webp)       | [dark](pictures/dark-start.webp)       |
| First start        | [light](pictures/light-first.webp)       | [dark](pictures/dark-first.webp)       |
| Choose quality     | [light](pictures/light-video.webp)       | [dark](pictures/dark-video.webp)       |
| Downloading        | [light](pictures/light-downloading.webp) | [dark](pictures/dark-downloading.webp) |
| Saved              | [light](pictures/light-saved.webp)       | [dark](pictures/dark-saved.webp)       |
| Queue              | [light](pictures/light-queue.webp)       | [dark](pictures/dark-queue.webp)       |
| History            | [light](pictures/light-history.webp)     | [dark](pictures/dark-history.webp)     |
| Settings           | [light](pictures/light-settings.webp)    | [dark](pictures/dark-settings.webp)    |
| About and licences | [light](pictures/light-about.webp)       | [dark](pictures/dark-about.webp)       |
| Problem            | [light](pictures/light-problem.webp)     | [dark](pictures/dark-problem.webp)     |
| Smallest window    | [light](pictures/light-small.webp)       | [dark](pictures/dark-small.webp)       |

## Logo

Two lines join into one, because Grabmux takes the video and the sound and merges them
into one file. It does not use YouTube's name, logo or colours. File: [logo.svg](logo.svg).

`build/icon.ico` has the same drawing in nine sizes, for Windows and the installer. At 16
pixels its outer lines are half a pixel further out, so that they stay sharp. If the logo
changes, make the icon again.

## Type

- Segoe UI Variable for all text. Windows already has it, and it stays sharp at every
  Windows scaling level.
- Bahnschrift for headings and the large percentage. It also comes with Windows, and its
  road-sign shapes are easy to read from a distance during a long download.

## Colours

Grabmux follows the light or dark setting of Windows. Settings can choose one of them.

| Name        | Light     | Dark      | Used for                                    |
| ----------- | --------- | --------- | ------------------------------------------- |
| Ink         | `#171b18` | `#f1f3ee` | Text                                        |
| Muted       | `#535b55` | `#aeb6af` | Secondary text                              |
| Background  | `#ffffff` | `#181c1a` | The page                                    |
| Sidebar     | `#eef0ea` | `#101312` | The menu and the title bar                  |
| Card        | `#ffffff` | `#202522` | Lists, fields and buttons                   |
| Border      | `#d8dcd3` | `#363d39` | Lines between parts                         |
| Edge        | `#7a827b` | `#7f8982` | Borders of fields and buttons               |
| Signal      | `#ffc629` | `#ffc629` | The main button, progress and the open page |
| Pale signal | `#fff1bf` | `#40371a` | The chosen quality and the running download |
| Mark        | `#171b18` | `#ffc629` | A chosen radio button or checkbox           |
| Error       | `#a3261b` | `#ff9d90` | Problems                                    |
| Good        | `#1e6b43` | `#84d6a8` | A finished download                         |
| Focus       | `#0a5bd3` | `#8bbcff` | Outline of the control in keyboard use      |

- The colours are in `src/renderer/src/styles.css`. The ones that Windows needs for the title
  bar are also in `src/main/window-colours.ts`.
- Text has a contrast of at least 4.5 to 1 in both themes, and borders of fields 3 to 1. A
  test checks this.
- Text on yellow is always `#171b18`. Yellow never carries meaning alone.

## Rules

- The window starts at 960 by 720 and can shrink to 640 by 440, which fits a small laptop
  screen at 150% scaling.
- One corner radius (4 px). Spacing steps: 4, 8, 12, 16, 24 and 32 px.
- No icons where a word works. Nothing moves, grows or glows when pointed at.
- The menu is on the left. On the other pages it also shows a download that is running.
- One yellow button for the main action of a page, and none where there is no main action.
- The Download button appears when a video was found. Then it stays in view with the save
  folder at every window size.
- The progress is drawn as two lines that join into one, as in the logo.
- Quality, Format and Subtitles fit in the starting window once the permission notice is
  confirmed. Subtitles are one line that opens when clicked.
- What is seldom needed is a text link: the log, moving and removing videos, and About,
  which opens from Settings.
- Each error shows one plain message, one next step, and the log.
