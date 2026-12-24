# Grabmux design

Open [screens.html](screens.html) in a browser to see every screen. Status: approved by
the owner on 2026-12-22 (GM-020).

## Logo

Two lines join into one, because Grabmux takes the video and the sound and merges them
into one file. It does not use YouTube's name, logo or colours. File: [logo.svg](logo.svg).

## Type

- Segoe UI Variable for all text. Windows already has it, and it stays sharp at every
  Windows scaling level.
- Bahnschrift for headings and the large percentage. It also comes with Windows, and its
  road-sign shapes are easy to read from a distance during a long download.

## Colours

| Name        | Value     | Used for                               |
| ----------- | --------- | -------------------------------------- |
| Ink         | `#1d211f` | Text and the main button               |
| Muted       | `#565d58` | Secondary text                         |
| Paper       | `#f5f5f1` | Page background                        |
| Surface     | `#ffffff` | Bars, fields and lists                 |
| Edge        | `#7a817b` | Borders of fields and buttons          |
| Signal      | `#ffc629` | Progress, current page, current step   |
| Pale signal | `#fff3c9` | The selected quality                   |
| Error       | `#a3261b` | Problems                               |
| Good        | `#1e6b43` | A finished download                    |
| Focus       | `#0a5bd3` | Outline of the control in keyboard use |

Yellow never carries text or meaning alone. Version 1.0 has a light theme only.

## Rules

- The window starts at 960 by 720 and can shrink to 640 by 440, which fits a small laptop
  screen at 150% scaling.
- One corner radius (4 px). Spacing steps: 4, 8, 12, 16, 24 and 32 px.
- No icons where a word works. Nothing moves, grows or glows when pointed at.
- The save folder and the Download button stay in view at every window size.
- Quality, Format and Subtitles fit in the starting window once the permission notice is
  confirmed. Subtitles are one line that opens when clicked.
- What is seldom needed is a text link: the log, removing a video from History, and About,
  which opens from Settings.
- Each error shows one plain message, one next step, and the log.
