/**
 * yt-dlp lets FFmpeg record a stream that is still running, and that ends at the first short loss of the
 * connection. This file records it in place of that: it fetches one piece after the other, waits when
 * the stream or the connection is gone for a moment, goes on where it was, and tells how much it has.
 * Each piece is written at once, so what is there can be used whenever the recording ends. An address
 * works only for some hours, so the site is asked again when it does not work any more.
 * If a new yt-dlp works in another way, streams are recorded as yt-dlp does it.
 */
export const RECORD_LIVE = `
import contextlib
import functools
import json
import re
import threading
import time
import urllib.parse

# How long to wait for a stream that sends nothing before the recording ends.
PATIENCE = 180
# After this long without anything new, the site is asked whether the stream still runs.
DOUBT = 45


def facebook():
    from yt_dlp.extractor.facebook import FacebookIE

    before = FacebookIE._extract_from_url

    # yt-dlp does not say whether a video of Facebook is a stream that still runs. The page does.
    @functools.wraps(before)
    def wrapped(self, *args, **kwargs):
        pages = []
        load, earlier = self._download_webpage, vars(self).get('_download_webpage')

        def download(*args, **kwargs):
            page = load(*args, **kwargs)
            pages.append(page or '')
            return page
        self._download_webpage = download
        try:
            info = before(self, *args, **kwargs)
        finally:
            del self._download_webpage
            if earlier:
                self._download_webpage = earlier
        if isinstance(info, dict) and re.search(r'"is_live_streaming":true|"broadcast_status":"LIVE"', ''.join(pages)):
            info['is_live'] = True
        return info
    FacebookIE._extract_from_url = wrapped


def record_live():
    from yt_dlp.downloader.external import FFmpegFD
    from yt_dlp.networking import Request
    from yt_dlp.networking.exceptions import HTTPError
    from yt_dlp.utils import DownloadCancelled, UserNotLive

    plain = FFmpegFD._call_downloader

    def pieces_in(text, base):
        number, length, start, found = 0, 0, None, []
        for line in map(str.strip, text.splitlines()):
            name, _, value = line.partition(':')
            if name == '#EXT-X-MEDIA-SEQUENCE':
                number = int(value)
            elif name == '#EXTINF':
                length = float(value.split(',')[0])
            elif name == '#EXT-X-MAP':
                start = urllib.parse.urljoin(base, re.search(r'URI="([^"]+)"', value).group(1))
            elif name in ('#EXT-X-KEY', '#EXT-X-BYTERANGE') and value != 'METHOD=NONE':
                raise ValueError(f'{name} is not supported')
            elif line and not line.startswith('#'):
                found.append((number, length, start, urllib.parse.urljoin(base, line)))
                number += 1
        return found, '#EXT-X-ENDLIST' in text

    class Recording:
        def __init__(self, fd, info):
            self.fd, self.info = fd, info
            self.tracks = info.get('requested_formats') or [info]
            self.urls = [track['url'] for track in self.tracks]
            self.over = threading.Event()
            self.lock = threading.Lock()
            self.why = None
            self.error = None
            self.seconds = self.missing = self.bytes = 0
            self.waits = False
            self.asked = 0

        def fetch(self, index, url):
            headers = self.tracks[index].get('http_headers') or self.info.get('http_headers') or {}
            with contextlib.closing(self.fd.ydl.urlopen(Request(url, headers=headers))) as answer:
                return answer.url, answer.read()

        def end(self, why):
            self.why = self.why or why
            self.over.set()

        def tell(self):
            self.fd.to_screen('@live ' + json.dumps({
                'seconds': round(self.seconds, 1), 'bytes': self.bytes,
                'missing': round(self.missing, 1), 'waits': self.waits}))

        def look_again(self, since):
            """The addresses of a stream work only for some hours. The site knows whether it still runs."""
            with self.lock:
                if self.asked > since:
                    return
                self.asked = time.monotonic()
                try:
                    reader = self.fd.ydl.get_info_extractor(self.info['extractor_key'])
                    now = reader.extract(self.info['webpage_url'])
                except UserNotLive:
                    return self.end('ended')
                except Exception as error:
                    return self.fd.write_debug(f'Grabmux could not ask again: {error}')
                if not (now.get('is_live') or now.get('live_status') == 'is_live'):
                    return self.end('ended')
                for index, track in enumerate(self.tracks):
                    same = next((one for one in now.get('formats') or [] if one.get('format_id') == track['format_id']), None)
                    if same:
                        self.urls[index] = same['url']

        def record(self, index):
            upcoming, start, last = None, None, time.monotonic()
            name = None
            while not self.over.is_set():
                pause, is_new, url = 2, False, self.urls[index]
                try:
                    base, text = self.fetch(index, url)
                    pieces, is_over = pieces_in(text.decode(), base)
                    if pieces:
                        pause = max(1, min(piece[1] for piece in pieces) / 2)
                        if upcoming is None:
                            upcoming = pieces[-2:][0][0]
                        elif pieces[-1][0] + len(pieces) < upcoming:
                            # The stream counts from the beginning again.
                            upcoming = pieces[0][0]
                    for number, length, wanted, address in pieces:
                        if number < upcoming or self.over.is_set():
                            continue
                        head = b''
                        if wanted and wanted != start:
                            head = self.fetch(index, wanted)[1]
                        try:
                            data = self.fetch(index, address)[1]
                        except HTTPError as error:
                            if error.status not in (404, 410):
                                raise
                            data = b''
                        if data:
                            name = name or f'video.f{index}.{"mp4" if wanted else "ts"}'
                            with open(name, 'ab', buffering=0) as file:
                                file.write(head + data)
                            start = wanted
                        lost = max(0, number - upcoming) + (not data)
                        upcoming = number + 1
                        last, is_new = time.monotonic(), True
                        with self.lock:
                            self.bytes += len(data)
                            if index == 0:
                                self.seconds += length if data else 0
                                self.missing += lost * length
                                self.waits = False
                            self.tell()
                    if is_over:
                        return self.end('ended')
                except ValueError as error:
                    self.error = str(error)
                    return self.end('failed')
                except Exception as error:
                    self.fd.write_debug(f'Grabmux waits for the stream: {type(error).__name__}')
                    if isinstance(error, HTTPError) and 400 <= error.status < 500:
                        self.look_again(last)
                silent = time.monotonic() - last
                if silent > PATIENCE:
                    return self.end('lost')
                if silent > DOUBT:
                    self.look_again(last)
                if silent > 10 and not is_new:
                    with self.lock:
                        self.waits = True
                        self.tell()
                self.over.wait(pause)

        def run(self):
            others = [threading.Thread(target=self.record, args=(index,), daemon=True)
                      for index in range(1, len(self.tracks))]
            for other in others:
                other.start()
            self.record(0)
            for other in others:
                other.join()
            if self.error:
                raise ValueError(self.error)
            self.fd.to_screen(f'@live-end {self.why}')

    def _call_downloader(self, tmpfilename, info_dict):
        tracks = info_dict.get('requested_formats') or [info_dict]
        if not info_dict.get('is_live') or any('m3u8' not in (one.get('protocol') or '') for one in tracks):
            return plain(self, tmpfilename, info_dict)
        Recording(self, info_dict).run()
        raise DownloadCancelled('The recording has ended')

    FFmpegFD._call_downloader = functools.wraps(plain)(_call_downloader)


for add in (facebook, record_live):
    with contextlib.suppress(Exception):
        add()
`.trimStart()
