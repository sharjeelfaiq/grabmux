/**
 * yt-dlp gives a clip of YouTube the name and the length of the clip, although it reads the whole video.
 * Grabmux saves a clip as a part of its video, and the user can also save all of it. So this file makes
 * yt-dlp say everything about the video, and beside that which part the clip is.
 */
export const CLIPS = `
import contextlib
import functools


def clips():
    from yt_dlp.extractor.youtube import YoutubeClipIE

    plain = YoutubeClipIE._real_extract

    @functools.wraps(plain)
    def _real_extract(self, url):
        clip = plain(self, url)
        video = clip['url']
        return {
            '_type': 'url_transparent',
            'url': video,
            'webpage_url': video,
            'ie_key': clip['ie_key'],
            'grabmux_clip': {
                'id': video.rpartition('=')[2],
                'start': clip['section_start'],
                'end': clip['section_end'],
            },
        }

    YoutubeClipIE._real_extract = _real_extract


with contextlib.suppress(Exception):
    clips()
`.trimStart()
