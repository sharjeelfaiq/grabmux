import { NAME_LISTS } from '@shared/backend/engines/additions/name-lists'
import { hasYtDlp, withYtDlp } from '../../yt-dlp-code'

// The real yt-dlp with made-up answers of the sites. None of them is contacted.
const run = hasYtDlp ? it : it.skip

const CHECK = `
import json, sys
sys.path.insert(0, sys.argv[1])
if sys.argv[2]:
    exec(sys.argv[2])
from datetime import datetime, timezone
from yt_dlp import YoutubeDL
from yt_dlp.extractor import twitch
from yt_dlp.extractor.kick import KickBaseIE, KickClipIE, KickVideosIE
from yt_dlp.utils import ExtractorError

def recording(**others):
    return {'id': '1', 'title': 'Kites', 'lengthSeconds': 63, 'owner': {'displayName': 'Kite Club'},
            'publishedAt': datetime.now(timezone.utc).isoformat(), 'self': {'isRestricted': False},
            'previewThumbnailURL': 'https://static-cdn.jtvnw.net/kite.jpg', **others}

running = {'previewThumbnailURL': 'https://vod-secure.twitch.tv/_404/404_processing_320x180.png'}
nodes = {
    'finished': recording(),
    'running': recording(**running),
    'old without a picture': recording(publishedAt='2026-01-01T10:00:00Z', **running),
    'for subscribers': recording(self={'isRestricted': True}),
}
facts = lambda one: [one.get(name) for name in ('channel', 'is_live', 'availability')]
marks = {name: facts(twitch._make_video_result(node)) for name, node in nodes.items()}

def call(self, path, *args, **kwargs):
    clip = {'id': 'clip_1', 'title': 'A kite', 'duration': 43, 'playback_url': 'https://clips.kick.com/kite.m3u8'}
    if path.startswith('v1/'):
        return {'data': clip if path == 'v1/clips/clip_new' else {'type': 'NOT_FOUND'}}
    return {'clip': clip} if path == 'v2/clips/clip_old' else {'message': 'Clip not found'}

PIECES = '#EXTM3U\\n#EXTINF:30.5,\\n1.ts\\n#EXTINF:14.25,\\n2.ts\\n#EXT-X-ENDLIST'
KickBaseIE._call_api = call
KickClipIE._extract_m3u8_formats = lambda self, url, *args, **kwargs: [{'url': url}]
KickClipIE._download_webpage = lambda self, *args, **kwargs: PIECES
ie = KickClipIE(YoutubeDL({'quiet': True}))
clips = {}
for name in ('clip_old', 'clip_new', 'clip_gone'):
    try:
        clip = ie._real_extract('https://kick.com/kites/clips/' + name)
        clips[name] = [clip['title'], clip['duration']]
    except ExtractorError as error:
        clips[name] = str(error)
video = {'title': 'Kites', 'status': 'public', 'thumbnail': {'src': 'https://web.kick.com/kite.jpeg', 'srcSet': ''}}
picture = KickVideosIE._extract_vod_metadata(video).get('thumbnail')
print(json.dumps({'marks': marks, 'clips': clips, 'picture': picture}))
`

run('tells which recordings of Twitch can be saved, and finds the newer clips of Kick', () => {
  expect(withYtDlp(CHECK, NAME_LISTS)).toEqual({
    marks: {
      finished: ['Kite Club', false, null],
      running: ['Kite Club', true, null],
      'old without a picture': ['Kite Club', false, null],
      'for subscribers': ['Kite Club', false, 'subscriber_only'],
    },
    clips: {
      clip_old: ['A kite', 44.75],
      clip_new: ['A kite', 44.75],
      clip_gone: 'Clip not found',
    },
    picture: 'https://web.kick.com/kite.jpeg',
  })
})

run('is still needed', () => {
  expect(withYtDlp(CHECK, '')).toMatchObject({
    marks: { running: [null, null, null], 'for subscribers': [null, null, null] },
    clips: { clip_old: ['A kite', 43], clip_new: 'Clip not found' },
    picture: null,
  })
})
