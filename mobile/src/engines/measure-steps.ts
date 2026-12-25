/**
 * Only in the test app. A plugin for yt-dlp that says when each step of reading a video begins and
 * ends, so that the owner can measure on their own phone. It names the kind of a request and never
 * its address, and it changes nothing about what is asked.
 */
export const MEASURE_STEPS = `
import contextlib
import functools
import os
import sys
import threading
import time
import urllib.parse

connecting = threading.local()


def say(text):
    sys.stderr.write(f'[debug] Grabmux step {time.time() * 1000:.0f} {text}\\n')
    sys.stderr.flush()


def seconds(start):
    return f'{time.monotonic() - start:.2f} s'


KINDS = (
    ('/watch', 'video page'),
    ('/tv', 'TV settings page'),
    ('/s/player/', 'player script'),
    ('/youtubei/v1/player', 'streams'),
    ('/youtubei/', 'other video data'),
    ('/api/manifest/', 'list of streams'),
    ('/videoplayback', 'test of a stream'),
)


def kind_of(request):
    path = urllib.parse.urlsplit(request if isinstance(request, str) else request.url).path
    return next((name for start, name in KINDS if path.startswith(start)), 'something else')


def wrap(owner, name):
    def put(make):
        before = getattr(owner, name)
        setattr(owner, name, functools.wraps(before)(make(before)))
    return put


def measure():
    import http.client

    import yt_dlp
    from yt_dlp.extractor.common import InfoExtractor
    from yt_dlp.extractor.youtube import YoutubeIE
    from yt_dlp.utils import Popen

    place = yt_dlp.__file__ or ''
    is_unpacked = os.path.isfile(place)
    is_translated = is_unpacked and os.path.isfile(getattr(yt_dlp, '__cached__', None) or '')
    say(f'yt-dlp has started, unpacked: {is_unpacked}, translated: {is_translated}')

    @wrap(http.client.HTTPSConnection, 'connect')
    def _(before):
        def connect(self):
            start = time.monotonic()
            try:
                return before(self)
            finally:
                connecting.time = getattr(connecting, 'time', 0) + time.monotonic() - start
                connecting.count = getattr(connecting, 'count', 0) + 1
        return connect

    @wrap(yt_dlp.YoutubeDL, 'urlopen')
    def _(before):
        def urlopen(self, request, *args, **kwargs):
            start = time.monotonic()
            connecting.time = connecting.count = 0
            kind = 'something'
            with contextlib.suppress(Exception):
                kind = kind_of(request)
            try:
                response = before(self, request, *args, **kwargs)
            except Exception as error:
                status = getattr(error, 'status', '')
                say(f'{kind}: failed after {seconds(start)}, {type(error).__name__} {status}')
                raise
            with contextlib.suppress(Exception):
                size = response.headers.get('Content-Length') or '?'
                packed = response.headers.get('Content-Encoding') or 'not packed'
                say(f'{kind}: answer after {seconds(start)}, connecting {connecting.time:.2f} s'
                    f' ({connecting.count}), {size} bytes, {packed}')
            return response
        return urlopen

    @wrap(InfoExtractor, '_download_webpage_handle')
    def _(before):
        def download(self, request, *args, **kwargs):
            start = time.monotonic()
            result = before(self, request, *args, **kwargs)
            with contextlib.suppress(Exception):
                size = len(result[0]) // 1024 if result else 0
                say(f'{kind_of(request)}: complete after {seconds(start)}, {size} KB unpacked')
            return result
        return download

    @wrap(Popen, '__init__')
    def _(before):
        def __init__(self, args, *rest, **kwargs):
            self.grabmux = (os.path.basename(str(args[0])), time.monotonic())
            return before(self, args, *rest, **kwargs)
        return __init__

    @wrap(Popen, 'communicate_or_kill')
    def _(before):
        def communicate_or_kill(self, *args, **kwargs):
            try:
                return before(self, *args, **kwargs)
            finally:
                name, start = self.grabmux
                say(f'program {name}: {seconds(start)}')
        return communicate_or_kill

    @wrap(YoutubeIE, '_real_extract')
    def _(before):
        def extract(self, *args, **kwargs):
            say('reading begins')
            try:
                return before(self, *args, **kwargs)
            finally:
                say('reading ends')
        return extract


with contextlib.suppress(Exception):
    measure()
`.trimStart()
