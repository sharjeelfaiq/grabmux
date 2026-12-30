/**
 * yt-dlp can let FFmpeg download only a part of a video. The picture can begin only at a full picture,
 * which is often a few seconds before the wished start, and yt-dlp does not look for it. Then the file
 * begins with sound alone, or with a beginning that only some players hide. This file looks for the full
 * picture first, begins there, and says where that is. It also goes on after a short loss of the
 * connection, and it keeps the command out of the log, because the cookies of the video stand in it.
 * FFmpeg waits forever for a server that has gone silent, and leaves out a piece that breaks off without
 * a word. So it gets a limit, and a part with a hole is saved again.
 * If a new yt-dlp works in another way, parts are cut as yt-dlp does it.
 */
export const CUT_PARTS = `
import contextlib
import functools
import json
import re
import subprocess

# A part is read from the internet, and nothing else is opened.
FROM_INTERNET = ['-protocol_whitelist', 'http,https,tls,tcp,httpproxy,crypto']
# In millionths of a second. yt-dlp itself also waits 20 seconds.
LIMIT = ['-rw_timeout', '20000000']
# Behind the full picture, so that rounding never leads to the one before it.
BEHIND = 0.01


def cut_parts():
    from yt_dlp.downloader.external import FFmpegFD
    from yt_dlp.postprocessor.ffmpeg import FFmpegPostProcessor
    from yt_dlp.utils import Popen

    plain = FFmpegFD._call_downloader

    def identity(self, info, one):
        cookies = self.ydl.cookiejar.get_cookies_for_url(one['url'])
        if cookies:
            yield from ('-cookies', ''.join(
                f'{cookie.name}={cookie.value}; path={cookie.path}; domain={cookie.domain};\\r\\n' for cookie in cookies))
        headers = one.get('http_headers') or info.get('http_headers')
        if headers:
            yield from ('-headers', ''.join(f'{key}: {value}\\r\\n' for key, value in headers.items()))

    def full_picture(self, info, wanted):
        if '-vn' in self._configuration_args(('_o1', '_o', '')):
            return None
        for one in info.get('requested_formats') or [info]:
            if one.get('vcodec') == 'none':
                continue
            stream = one.get('manifest_stream_number')
            out, _, code = Popen.run([
                FFmpegPostProcessor(self).probe_executable, '-v', 'error', *FROM_INTERNET, *LIMIT, *identity(self, info, one),
                # The plus counts from the start of the video, whose own clock may begin later.
                '-read_intervals', f'+{wanted}%+#1', '-select_streams', 'v:0' if stream is None else str(stream),
                '-show_entries', 'packet=pts_time:format=start_time', '-of', 'json', one['url'],
            ], text=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=60)
            found = json.loads(out)
            first = float(found['packets'][0]['pts_time'])
            with contextlib.suppress(Exception):
                first -= float(found['format']['start_time'])
            return max(first, 0) if code == 0 and first <= wanted else None
        return None

    def steady(one):
        if not re.match(r'https?$', one.get('protocol') or ''):
            return one
        options = one.get('downloader_options') or {}
        size = options.get('http_chunk_size')
        return {**one, 'downloader_options': {**options, 'ffmpeg_args': [
            *(options.get('ffmpeg_args') or []),
            *('-reconnect', '1', '-reconnect_on_network_error', '1', '-reconnect_streamed', '1'),
            *('-reconnect_max_retries', '5', '-reconnect_delay_max', '30'),
            *(('-request_size', str(size)) if size else ()),
        ]}}

    def slowly(self, info):
        # FFmpeg knows no limit in bytes, but it can read only so many seconds of the video in one.
        # It reads picture and sound side by side, so both count.
        limit = self.params.get('ratelimit')
        length = info.get('duration') or 0
        rate = 0
        for one in info.get('requested_formats') or [info]:
            size = one.get('filesize') or one.get('filesize_approx') or 0
            rate += (one.get('tbr') or 0) * 125 or (size / length if length else 0)
        return ['-readrate', f'{limit / rate:.3f}'] if limit and rate else []

    def holes(self, file):
        # Pictures can stand still for long, but sound never has a gap of its own.
        out, _, _ = Popen.run([
            FFmpegPostProcessor(self).probe_executable, '-v', 'error', '-select_streams', 'a:0',
            '-show_entries', 'packet=pts_time', '-of', 'csv=p=0', file,
        ], text=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=600)
        times = [float(one) for one in re.findall(r'^-?[\\d.]+', out, re.M)]
        return [round(at) for at, then in zip(times, times[1:]) if then - at > 0.5]

    def without_holes(self, tmpfilename, info):
        # A whole file goes on where it stopped. Only pieces can be left out.
        parts = info.get('requested_formats') or [info]
        if all(re.match(r'https?$', one.get('protocol') or '') for one in parts):
            return plain(self, tmpfilename, info)
        before = None
        for rest in (2, 1, 0):
            code = plain(self, tmpfilename, info)
            if code and rest:
                # Half a piece can also be something that FFmpeg does not understand.
                continue
            if code:
                return code
            found = []
            with contextlib.suppress(Exception):
                found = holes(self, tmpfilename)
            # What is missing in the same place twice is missing in the video itself.
            if not found or found == before:
                return code
            before = found
            self.to_screen(f'Grabmux: pieces are missing at {found}. Once more')
        self.report_error('Connection reset: pieces of the video are missing')
        return 1

    def _call_downloader(self, tmpfilename, info_dict):
        wanted = info_dict.get('section_start')
        if wanted is None:
            return plain(self, tmpfilename, info_dict)
        first = None
        if wanted > 0:
            with contextlib.suppress(Exception):
                first = full_picture(self, info_dict, wanted)
        info = steady(info_dict)
        if info.get('requested_formats'):
            info['requested_formats'] = [steady(one) for one in info['requested_formats']]
        if first is not None:
            info = {**info, 'section_start': first + BEHIND if first > 0 else 0}
        # Sites round the length of a video, so its end is wherever it ends.
        if info.get('section_end') and info['section_end'] >= (info.get('duration') or float('inf')):
            info = {**info, 'section_end': None}
        parts = info.get('requested_formats') or [info]
        # yt-dlp writes some lists of pieces into a file of its own.
        is_own_file = any(one.get('hls_media_playlist_data') for one in parts)
        more = {'_i': [*([] if is_own_file else FROM_INTERNET), *LIMIT, *slowly(self, info)]}
        if info.get('ext') == 'flac':
            # Only then does the file know its own length. The sound stays the same to the last bit.
            more['_o'] = ['-c:a', 'flac']
        usual = self._configuration_args
        self._configuration_args = lambda keys, *args, **kwargs: [
            *usual(keys, *args, **kwargs), *(arg for key in keys for arg in more.get(key, []))]
        self._debug_cmd = lambda *args, **kwargs: None
        self.to_screen('@part ' + json.dumps(wanted if first is None else first))
        return without_holes(self, tmpfilename, info)

    FFmpegFD._call_downloader = functools.wraps(plain)(_call_downloader)


with contextlib.suppress(Exception):
    cut_parts()
`.trimStart()
