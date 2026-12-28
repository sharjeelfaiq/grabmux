import { MUSIC_LISTS } from '@shared/backend/engines/additions/music-lists'
import { hasYtDlp, withYtDlp } from '../../yt-dlp-code'

// The real yt-dlp with made-up answers. None of the sites is contacted.
const run = hasYtDlp ? it : it.skip

const CHECK = `
import html, json, sys
sys.path.insert(0, sys.argv[1])
exec(sys.argv[2], {})
from yt_dlp import YoutubeDL
from yt_dlp.extractor.bandcamp import BandcampAlbumIE
from yt_dlp.extractor.mixcloud import MixcloudUserIE
from yt_dlp.extractor.soundcloud import SoundcloudBaseIE, SoundcloudSetIE, SoundcloudUserIE
ydl = YoutubeDL({'quiet': True})
FACTS = ('title', 'duration', 'channel', 'upload_date', 'thumbnail', 'availability', 'url')
asked = []

def shown(info):
    return [[one.get(name) for name in FACTS] for one in info['entries']]

def track(number, name, policy='ALLOW'):
    return {
        'id': number, 'title': name, 'full_duration': 90500, 'duration': 30000, 'policy': policy,
        'created_at': '2026-10-08T22:29:30Z', 'permalink_url': 'https://soundcloud.com/kites/' + name,
        'artwork_url': 'https://i1.sndcdn.com/artworks-' + name + '-large.jpg', 'user': {'username': 'Kite Club'},
    }

def answer(self, url, *args, query=None, **kwargs):
    asked.append(query.get('ids', 'page'))
    if 'ids' in query:
        return [track(int(number), 'kite' + number) for number in query['ids'].split(',')]
    return {'collection': [track(1, 'red'), {'track': track(2, 'blue', 'SNIP')}], 'next_href': None}
SoundcloudBaseIE._call_api = answer

rest = [{'id': number} for number in range(2, 54)]
known = shown(SoundcloudSetIE(ydl)._extract_set({'id': 9, 'title': 'Hills', 'tracks': [track(1, 'red'), *rest]}))
profile = {'entries': SoundcloudUserIE(ydl)._entries('https://api-v2.soundcloud.com/users/1/tracks', '1')}
answers = [known[:2], len(known), [len(one.split(',')) for one in asked], shown(profile)]

album = {'artist': 'Kite Club', 'current': {'title': 'Hills'}, 'trackinfo': [
    {'track_id': 1, 'title': 'Red', 'title_link': '/track/red', 'duration': 90.5, 'file': {'mp3-128': 'https://t4.bcbits.com/red'}},
    {'track_id': 2, 'title': 'Blue', 'title_link': '/track/blue', 'duration': 60.0, 'file': None},
]}
page = '<meta property="og:image" content="https://f4.bcbits.com/img/kite.jpg"><script data-tralbum="' + html.escape(json.dumps(album)) + '">'
BandcampAlbumIE._download_webpage = lambda *args, **kwargs: page
answers.append(shown(BandcampAlbumIE(ydl)._real_extract('https://kites.bandcamp.com/album/hills')))

def mix(name, exclusive):
    return {'node': {
        'slug': name, 'url': 'https://www.mixcloud.com/kites/' + name + '/', 'name': name, 'audioLength': 3600,
        'publishDate': '2026-10-08T22:29:30Z', 'isExclusive': exclusive,
        'picture': {'url': 'https://thumbnailer.mixcloud.com/' + name}, 'owner': {'displayName': 'Kite Club', 'username': 'kites'},
    }}
MixcloudUserIE._call_api = lambda *args, **kwargs: {
    'displayName': 'Kite Club', 'biog': '',
    'uploads': {'edges': [mix('red', False), mix('blue', True)], 'pageInfo': {'endCursor': '', 'hasNextPage': False}},
}
answers.append(shown(MixcloudUserIE(ydl)._real_extract('https://www.mixcloud.com/kites/uploads/')))
print(json.dumps(answers))
`

run('names the tracks in the lists of the music sites, and those that are not given out', () => {
  const onSoundCloud = (name: string, availability: string | null = null) => [
    ...[name, 90.5, 'Kite Club', '20261008'],
    `https://i1.sndcdn.com/artworks-${name}-t300x300.jpg`,
    availability,
    `https://soundcloud.com/kites/${name}`,
  ]
  const cover = 'https://f4.bcbits.com/img/kite.jpg'
  const onMixcloud = (name: string, availability: string | null) => [
    ...[name, 3600, 'Kite Club', '20261008', `https://thumbnailer.mixcloud.com/${name}`],
    availability,
    `https://www.mixcloud.com/kites/${name}/`,
  ]
  const link = 'https://kites.bandcamp.com/track'
  expect(withYtDlp(CHECK, MUSIC_LISTS)).toEqual([
    [onSoundCloud('red'), onSoundCloud('kite2')],
    53,
    // The names that the set left out are asked for in parts.
    [50, 2],
    [onSoundCloud('red'), onSoundCloud('blue', 'premium_only')],
    [
      ['Red', 90.5, null, null, cover, null, `${link}/red`],
      ['Blue', 60, null, null, cover, 'premium_only', `${link}/blue`],
    ],
    [onMixcloud('red', null), onMixcloud('blue', 'premium_only')],
  ])
})
