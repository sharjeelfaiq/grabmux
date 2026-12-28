/**
 * A part of the plugin in keep-player.ts. FFmpeg, which fetches parts and some streams, knows only
 * plain HTTP proxies. It ignores all others without a word and goes to the
 * site directly, so it is not started with one of them. classify-failure.ts knows this message.
 */
export const PLAIN_PROXY = `
import contextlib
import functools


def plain_proxy():
    from yt_dlp.downloader.external import FFmpegFD

    before = FFmpegFD._call_downloader

    @functools.wraps(before)
    def call(self, tmpfilename, info_dict):
        for proxy in self.ydl.proxies.values():
            if proxy and '://' in proxy and not proxy.startswith('http://'):
                self.report_error('FFmpeg cannot use this kind of proxy')
                return 1
        return before(self, tmpfilename, info_dict)
    FFmpegFD._call_downloader = call


with contextlib.suppress(Exception):
    plain_proxy()
`.trimStart()
