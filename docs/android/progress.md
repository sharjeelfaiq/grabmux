# Progress of the Android app

How far each ticket is. The tickets themselves are in the "Grabmux" tab of the owner's Task
Tracker sheet. A ticket is done only when what it asks for was checked. "Owner" means that only the
owner can do it.

| Ticket | What                                                    | State       | Checked, or what is still open                                                                                                |
| ------ | ------------------------------------------------------- | ----------- | ----------------------------------------------------------------------------------------------------------------------------- |
| GM-089 | Write down the rules for the Android app                | Done        | Waits for the owner's merge                                                                                                   |
| GM-090 | Move the desktop app into its own folder                | In progress | Moved. Waits for the checks on GitHub                                                                                         |
| GM-091 | Move the shared code to a shared folder                 | In progress | Moved. Waits for the checks on GitHub                                                                                         |
| GM-092 | Keep Android and desktop releases apart                 | In progress | Built and tested here. Waits for the checks on GitHub, and must reach main before an Android release                          |
| GM-093 | Set up the Expo project and its checks                  | In progress | Built. The first build on GitHub is running                                                                                   |
| GM-094 | Build the download programs for Android                 | Done        | Built on GitHub for arm64-v8a and x86_64. yt-dlp, Python, QuickJS and FFmpeg ran on an Android 16 emulator on 2026-12-24      |
| GM-095 | Build a safe runner for programs on Android             | In progress | 9 of 10 tests passed on the emulator. The last one looked for programs under a wrong name, corrected                          |
| GM-096 | Make a trial app for the owner's phone                  | To do       |                                                                                                                               |
| GM-097 | Try 10 real videos on the owner's phone                 | Owner       | Owner, 2026-12-25: does not hold up the public release                                                                        |
| GM-098 | Share the desktop backend with the Android app          | In progress | Both apps use shared/src/backend. The phone backend downloads, joins and saves test clips on a computer; the emulator is next |
| GM-099 | Give the shared backend files and a database on Android | To do       |                                                                                                                               |
| GM-100 | Install and repair the download engine on the phone     | To do       |                                                                                                                               |
| GM-101 | Save videos to Downloads or a chosen folder             | To do       |                                                                                                                               |
| GM-102 | Keep downloads running in the background                | To do       |                                                                                                                               |
| GM-103 | Connect the screens to the backend                      | To do       |                                                                                                                               |
| GM-104 | Test the whole backend on an Android emulator           | To do       |                                                                                                                               |
| GM-105 | Design the phone screens                                | To do       |                                                                                                                               |
| GM-106 | Build the app frame, themes and first start             | To do       |                                                                                                                               |
| GM-107 | Add the link field and video details                    | To do       |                                                                                                                               |
| GM-108 | Add quality, format and audio choices                   | To do       |                                                                                                                               |
| GM-109 | Add progress, cancel and the finished file              | To do       |                                                                                                                               |
| GM-110 | Add Settings and the save folder                        | To do       |                                                                                                                               |
| GM-111 | Show clear problems with a log                          | To do       |                                                                                                                               |
| GM-112 | Continue unfinished downloads                           | To do       |                                                                                                                               |
| GM-113 | Add the queue                                           | To do       |                                                                                                                               |
| GM-114 | Paste several links at once                             | To do       |                                                                                                                               |
| GM-115 | Save subtitles                                          | To do       |                                                                                                                               |
| GM-116 | Add the history                                         | To do       |                                                                                                                               |
| GM-117 | Tell when a download or the queue ends                  | To do       |                                                                                                                               |
| GM-118 | Open a video from other apps                            | To do       |                                                                                                                               |
| GM-119 | Update the download engine in the app                   | To do       |                                                                                                                               |
| GM-120 | Add the optional YouTube sign-in                        | To do       |                                                                                                                               |
| GM-121 | Add About, licences and the feedback form               | To do       |                                                                                                                               |
| GM-122 | Add the icon and start screen                           | To do       |                                                                                                                               |
| GM-123 | Add updates for the app itself                          | To do       |                                                                                                                               |
| GM-124 | Make the app usable for everyone                        | To do       |                                                                                                                               |
| GM-125 | Test the full app on Android 10 and the newest Android  | To do       |                                                                                                                               |
| GM-126 | Review security and privacy                             | To do       |                                                                                                                               |
| GM-127 | Measure speed, size and battery use                     | To do       |                                                                                                                               |
| GM-128 | Automate signed release builds                          | To do       |                                                                                                                               |
| GM-129 | Check that no desktop function was missed               | To do       |                                                                                                                               |
| GM-130 | Write the guide for users and for maintenance           | To do       |                                                                                                                               |
| GM-131 | Pass the acceptance tests on real phones                | Owner       | Owner, 2026-12-25: does not hold up the public release. Until done, the release notes and the website say so                  |
| GM-132 | Ask the lawyer about the Android app                    | Done        | Owner, 2026-12-25: the lawyer's go-ahead also covers the Android app. The question did not name the optional sign-in          |
| GM-133 | Decide about Google's developer registration            | Owner       |                                                                                                                               |
| GM-134 | Publish the first Android version                       | Owner       |                                                                                                                               |
