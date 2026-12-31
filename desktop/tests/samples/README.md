# Test samples

The JSON files follow the shape of yt-dlp's `--dump-single-json` output. They were
written by hand for the tests: titles, sizes and addresses are made up.

`progress.txt` is real yt-dlp output from a small local clip, recorded on
2026-12-22 and trimmed to the fields that Grabmux asks for.

`bot-check.txt` is real yt-dlp output, recorded on 2026-12-22.

`errors.json` holds yt-dlp's error messages with the source of each. Those marked
"recorded" were made on 2026-12-22 without contacting YouTube. The others come from
public bug reports, with the video IDs replaced and long help texts shortened. The
message for paid videos is YouTube's own text, put in the form that yt-dlp uses.

The files of TikTok, Facebook, Instagram, X and Reddit are what yt-dlp's own code makes of made-up pages of these
sites, recorded on 2026-12-25 without contacting them. Their errors are copied from that code.

The file of Threads is what our own reader and yt-dlp make of made-up pages, recorded on 2026-12-31.

`desktop/tests/unit/sites/sample-files.test.ts` checks that no sample holds anything of a real person or device.

The files of Vimeo, Dailymotion, Twitch, Kick, Pinterest, Snapchat, LinkedIn, Bluesky, SoundCloud, Bandcamp and Mixcloud are real answers for public videos, recorded on 2026-12-25. Every title, name,
ID and address is replaced.
