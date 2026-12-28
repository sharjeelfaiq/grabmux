/** FFmpeg's own names of what Grabmux saves and joins: video, sound, subtitles and pictures. */
const FORMATS = [
  ...['mov', 'matroska', 'mpegts', 'mpeg', 'flv', 'live_flv', 'avi', 'asf'],
  ...['mp3', 'aac', 'ac3', 'eac3', 'ogg', 'flac', 'wav', 'w64', 'aiff', 'caf', 'amr'],
  ...['srt', 'webvtt', 'ass', 'lrc', 'ffmetadata'],
  ...['jpeg_pipe', 'png_pipe', 'webp_pipe'],
].join(',')

const allow = (formats: string, protocol = 'file') => [
  ...['-protocol_whitelist', protocol, '-format_whitelist', formats],
]
const ONLY_FORMATS = allow(FORMATS)

/** How FFmpeg and FFprobe open a file: only this one, and only as one of the formats above. */
export const openFile = (file: string): string[] => [...ONLY_FORMATS, '-i', file]

/** The same for a file that goes into the program. */
export const OPEN_INPUT = [...allow(FORMATS, 'pipe'), '-i', 'pipe:0']

/** The same for a list that Grabmux wrote itself, and for each file in it. */
export const openOwnList = (list: string): string[] => [
  ...['-f', 'concat', '-safe', '0', ...allow(`concat,${FORMATS}`), '-i', list],
]

/** The same for each file that yt-dlp gives to FFmpeg. The plugin below adds it for FFprobe. */
export const FORMAT_ARGS = ['--postprocessor-args', `ffmpeg_i:${ONLY_FORMATS.join(' ')}`]

/** yt-dlp says this about a download that is something else. classify-failure.ts knows it. */
export const NO_MEDIA = 'This file has no format of a video or a sound'

/**
 * A stricter check of file formats. It looks at the first bytes of each download, before any program
 * opens the file. What is neither video nor sound is deleted, and so are subtitles that are a list.
 */
export const FILE_FORMATS = `
import contextlib
import functools
import os
import re

from yt_dlp import YoutubeDL
from yt_dlp.postprocessor.ffmpeg import FFmpegPostProcessor
from yt_dlp.utils import DownloadError

NO_MEDIA = '${NO_MEDIA}'
ONLY_FORMATS = ${JSON.stringify(ONLY_FORMATS)}
# What each kind of file begins with.
MEDIA = re.compile(
    rb'.{4}(ftyp|styp|moov|moof|mdat|free|skip|wide|sidx|emsg|pnot|uuid)|\\x1a\\x45\\xdf\\xa3|FLV|\\x00\\x00\\x01[\\xb3\\xba]'
    rb'|RIFF|RF64|riff|\\x30\\x26\\xb2\\x75|ID3|\\xff[\\xe0-\\xff]|\\x0b\\x77|OggS|fLaC|FORM|caff|#!AMR'
    rb'|\\x47.{187}\\x47|.{4}\\x47.{191}\\x47', re.S)
LIST = re.compile(rb'\\s*(#EXTM3U|ffconcat|v=0|\\[playlist\\]|<asx|<smil|<playlist)|.*<MPD\\b', re.S | re.I)


def is_wanted(file, is_subtitle):
    with open(file, 'rb') as opened:
        start = opened.read(4096)
    if is_subtitle:
        return not LIST.match(start.removeprefix(b'\\xef\\xbb\\xbf').replace(b'\\0', b''))
    # An empty file is a failure that yt-dlp explains itself.
    return not start or bool(MEDIA.match(start))


def look_at_downloads():
    plain = YoutubeDL.dl

    @functools.wraps(plain)
    def dl(self, name, info, subtitle=False, test=False):
        result = plain(self, name, info, subtitle, test)
        if not test and os.path.isfile(name) and not is_wanted(name, subtitle):
            os.remove(name)
            if subtitle:
                raise DownloadError(NO_MEDIA)
            self.report_error(NO_MEDIA)
            return False, False
        return result

    YoutubeDL.dl = dl


def probe_formats():
    facts, codec = FFmpegPostProcessor.get_metadata_object, FFmpegPostProcessor.get_audio_codec

    @functools.wraps(facts)
    def get_metadata_object(self, path, opts=[]):
        return facts(self, path, [*opts, *ONLY_FORMATS])

    @functools.wraps(codec)
    def get_audio_codec(self, path):
        with contextlib.suppress(Exception):
            streams = self.get_metadata_object(path)['streams']
            return next((one['codec_name'] for one in streams if one.get('codec_type') == 'audio'), None)
        return None

    FFmpegPostProcessor.get_metadata_object = get_metadata_object
    FFmpegPostProcessor.get_audio_codec = get_audio_codec


look_at_downloads()
probe_formats()
`.trimStart()
