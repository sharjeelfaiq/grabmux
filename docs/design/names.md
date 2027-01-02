# Names that say what they do

Made for GM-336 on 2026-12-27 from the code of both apps. The owner approved it the same day, and both apps have these names
now. `shared/src/facts/app/functions.ts` is the list that they take them from. About 500 names, buttons and short texts were compared. Nearly all are clear, and both apps already use the same words
for the same thing. So only these change.

## Change

| Before                                       | Now                                                            | Where                                      | Why                                                                                                               |
| -------------------------------------------- | -------------------------------------------------------------- | ------------------------------------------ | ----------------------------------------------------------------------------------------------------------------- |
| Keep this list                               | Follow this channel, Follow this playlist, Follow this profile | Panel of a list                            | "Keep" sounds like saving the list. It does not say that new videos follow, and in the test app it was overlooked |
| Lists you keep                               | Following                                                      | Downloading                                | The word that TikTok, Instagram and Twitch use for it. It is always there, also when it is empty                  |
| Look for new videos, Look again, Check now   | Look for new videos                                            | Following                                  | Three names for one button                                                                                        |
| Look at                                      | Look at this time                                              | Following, the time                        | On its own, "Look at" says nothing, above all in a screen reader                                                  |
| Part                                         | Only a part                                                    | Options                                    | "Part" can also be a part of a playlist or of the app                                                             |
| Also save                                    | Extra files                                                    | Options                                    | It says that the picture and the description become files of their own                                            |
| Largest size                                 | Largest file size                                              | Options, lists, presets                    | It could also be the size of the picture                                                                          |
| Connection                                   | Proxy and connection                                           | Settings, Internet                         | People who need a proxy look for that word                                                                        |
| Several pieces at once                       | Load several pieces at once                                    | Settings, Internet                         | Says who does what                                                                                                |
| Only without a data limit                    | Download only without a data limit                             | Settings, Internet, on Windows             | The phone says "Download only on Wi-Fi". Both now begin the same way                                              |
| Versions                                     | Updates and versions                                           | Settings, App                              | Whoever wants to update looks for "update"                                                                        |
| Stop by itself                               | Stop playing                                                   | Listening                                  | One name for two things. With its choices it reads "Stop playing: 30 minutes"                                     |
| Stop by itself                               | Stop recording                                                 | A stream                                   | The same: "Stop recording: When the stream ends"                                                                  |
| Links in a text file, Links from a text file | Links from a text file                                         | Settings, Search, the file window          | One thing, two names                                                                                              |
| Queue at a chosen time                       | Start the queue later                                          | Downloading, for screen readers on Windows | The window that opens is called that already                                                                      |
| Show page for Firefox, for Chrome or Edge    | Open page for Firefox, for Chrome or Edge                      | Sign-in, on the phone                      | Windows says "Open"                                                                                               |

Since GM-584, "Mixed" in the order of the player is called Shuffle, as it is while watching.

## Following in at most three presses

Before, it took seven after the link is open: Keep this list, Close, Downloading, Lists you keep, Change, the switch, Save
choice. Now:

1. **Follow this channel.** The choice opens at once: Only when I ask, Once a day, Once a week.
2. Choose one. "Only when I ask" is chosen at first, so nothing is saved by itself until you say so.
3. **Follow.**

Quality, folder, collection and time stay in the same panel, below the choice. All limits stay as they are.

## New texts

| Where                                    | Text                                                                                              |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Following, empty                         | Follow a channel, playlist or profile, and Grabmux finds its new videos. Paste its link to begin. |
| Panel, after following                   | You follow this channel.                                                                          |
| Settings, App, Terminal, only on Windows | Save videos by typing a command, for example in PowerShell. Then the example, with Copy           |

## Looked at and left

| Name                                                           | Why it stays                                                                                                              |
| -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Later                                                          | Beside Download it is clear, and the list calls it the same. GM-336 asks a few people whether they understand it          |
| Not saved                                                      | Stands in Saved, beside All, Videos and Sound. "Failed" alone would leave open what failed                                |
| Inside the file                                                | The line shows what is in it: details, chapters and covers                                                                |
| Move to another device                                         | Says when you need it. The search of GM-338 will also find it with "backup"                                               |
| Back up and restore                                            | Names both directions. It stands below "Move to another device", which takes only the list, and each says so of the other |
| Use Google Drive                                               | People know the name. The line below says which folder was found, so nobody takes it for a sign-in                        |
| Google Drive                                                   | On the phone it opens the app of that name. "Save to Drive" would promise what only the user does there                   |
| Send                                                           | Holds every way to give a video away, so Share would be too narrow. Share stays the name of Android's own menu (GM-581)   |
| Yes, I pressed Save                                            | Android tells Grabmux nothing about it, so a plain "Yes" would be a guess                                                 |
| Paired devices, Sign-ins, Close button, Sponsor parts, Presets | Each line shows its present choice, and a press explains it                                                               |
| Videos you saved before                                        | It is a list that Grabmux remembers, and it can be forgotten there                                                        |
| Names in the code, the database and the terminal               | Nobody sees the first two, and scripts of people use the third                                                            |
