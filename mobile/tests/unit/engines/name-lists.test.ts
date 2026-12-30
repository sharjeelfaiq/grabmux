import { NAME_LISTS } from '@shared/backend/engines/additions/name-lists'
import { hasYtDlp, withYtDlp } from '../../yt-dlp-code'

// The real yt-dlp with made-up answers of the sites. None of them is contacted.
const run = hasYtDlp ? it : it.skip

const CHECK = `
import json, sys
sys.path.insert(0, sys.argv[1])
if sys.argv[2]:
    exec(sys.argv[2])
from yt_dlp import YoutubeDL
from yt_dlp.extractor.dailymotion import DailymotionPlaylistBaseIE, DailymotionUserIE
from yt_dlp.extractor.vimeo import VimeoAlbumIE

asked = []

def call(self, kind, xid, fields, note, filter_extra=None):
    asked.append(fields)
    if 'videos' not in fields:
        return {'displayName': 'Kite Club', 'name': 'Kites'}
    node = {'xid': 'x9kite1', 'url': 'https://www.dailymotion.com/video/x9kite1'}
    if 'title' in fields:
        node.update(title='Red kites', duration=61, createdAt='2026-12-24T10:00:00+00:00',
                    isPrivate=False, isPasswordProtected=True, thumbnail='https://s1.dmcdn.net/kite')
    return {'videos': {'edges': [{'node': node}]}}

DailymotionPlaylistBaseIE._call_api = call

def load(self, url, video_id, note=None, *args, query={}, **kwargs):
    asked.append(query.get('fields'))
    video = {'link': 'https://vimeo.com/900000001/abc123def4', 'uri': '/videos/900000001'}
    if 'name' in query.get('fields', ''):
        video.update(name='Blue kites', duration=62, release_time='2026-12-23T10:00:00+00:00', privacy={'view': 'anybody'})
    return {'data': [video]}

VimeoAlbumIE._download_json = load
VimeoAlbumIE._fetch_viewer_info = lambda *args, **kwargs: {'jwt': 'x'}
VimeoAlbumIE._get_embed_params = lambda *args, **kwargs: {}
VimeoAlbumIE._get_album_data_and_hashed_pass = lambda *args, **kwargs: ({'name': 'Kites'}, None)

ydl = YoutubeDL({'quiet': True})
answers = []
for ie, link in ((DailymotionUserIE, 'https://www.dailymotion.com/user/kites'), (VimeoAlbumIE, 'https://vimeo.com/showcase/1')):
    info = ie(ydl)._real_extract(link)
    facts = ('id', 'title', 'duration', 'upload_date', 'availability')
    videos = [[video.get(name) for name in facts] for video in info['entries'].getslice(0, 1)]
    answers.append([info.get('title'), videos])
print(json.dumps({'answers': answers, 'requests': len(asked)}))
`

run('gives the videos of a list their titles, without more requests for them', () => {
  expect(withYtDlp(CHECK, NAME_LISTS)).toEqual({
    answers: [
      ['Kite Club', [['x9kite1', 'Red kites', 61, '20261224', 'needs_auth']]],
      ['Kites', [['900000001', 'Blue kites', 62, '20261223', null]]],
    ],
    // One more for the name of the account.
    requests: 3,
  })
})

run('is still needed', () => {
  expect(withYtDlp(CHECK, '')).toEqual({
    answers: [
      [null, [['x9kite1', null, null, null, null]]],
      ['Kites', [['900000001', null, null, null, null]]],
    ],
    requests: 2,
  })
})
