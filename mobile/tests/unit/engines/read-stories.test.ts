import { READ_STORIES } from '@shared/backend/engines/additions/read-stories'
import { SAY_PUBLIC } from '@shared/backend/engines/additions/say-public'
import { hasYtDlp, withYtDlp } from '../../yt-dlp-code'

// The real yt-dlp with made-up pages. Instagram is not contacted.
const run = hasYtDlp ? it : it.skip

const CHECK = `
import json, sys
sys.path.insert(0, sys.argv[1])
from yt_dlp.extractor.instagram import InstagramStoryIE
if sys.argv[4] == 'repaired':
    InstagramStoryIE._real_extract = lambda self, url: self.playlist_result([], playlist_title='own reader')
exec(sys.argv[2])
exec(sys.argv[3])
from yt_dlp import YoutubeDL

class Answer:
    def __init__(self, url):
        self.url = url

FIRST = 3570766765028588800
def item(number, is_video=True, **more):
    sizes = [{'url': f'https://x.example/{number}-{width}.jpg', 'width': width, 'height': width * 2} for width in (1080, 320)]
    one = {'pk': str(FIRST + number), 'audience': None, 'image_versions2': {'candidates': sizes}, **more}
    if is_video:
        one['video_versions'] = [{'url': f'https://x.example/{number}.mp4', 'type': 101}]
    return one

def reel(*items, **more):
    return {'id': '7', 'user': {'pk': '7', 'username': 'kites'}, 'items': items, **more}
OPEN = {'pk': '7', 'username': 'kites', 'is_private': False}
OTHER = {'id': '9', 'user': {'username': 'other'}, 'items': [item(50)]}

def page(*reels, owner=OPEN, is_connection=False):
    name = 'xdt_api__v1__feed__reels_media'
    data = {name: {'reels_media': reels}}
    if is_connection:
        data = {name + '__connection': {'edges': [{'node': one} for one in reels]}}
    return '<script type="application/json" data-sjs>' + json.dumps([{'data': data}, owner]) + '</script>'

def read(path, html, opened=None, is_signed_in=True):
    asked = []
    def handle(self, url, *args, **kwargs):
        asked.append(url)
        return html, Answer(opened or url)
    InstagramStoryIE._download_webpage_handle = handle
    InstagramStoryIE._is_logged_in = property(lambda self: is_signed_in)
    try:
        info = InstagramStoryIE(YoutubeDL({'quiet': True, 'noplaylist': True}))._real_extract(
            'https://www.instagram.com/stories/' + path)
    except Exception as error:
        assert len(asked) == 1
        return str(error).partition(';')[0]
    def brief(one):
        kind = 'photo' if one.get('grabmux_photo') else 'video' if one.get('formats') else 'nothing'
        return [kind, one['title'], one.get('availability')]
    return [info['title'], *map(brief, info['entries'])] if 'entries' in info else brief(info)

if sys.argv[4] == 'repaired':
    print(json.dumps(read('kites/', '')))
    sys.exit()
both = [item(1), item(2, False)]
silent = item(1)
del silent['audience']
HOME = 'https://www.instagram.com'
print(json.dumps({
    'story': read('kites/', page(OTHER, reel(*both, item(3, audience='besties')))),
    'connection': read('kites/', page(reel(item(1)), is_connection=True)),
    'only photos': read('kites/', page(reel(item(2, False)))),
    'one video': read(f'kites/{FIRST + 1}/', page(reel(*both))),
    'one photo': read(f'kites/{FIRST + 2}/', page(reel(*both))),
    'one that ended': read(f'kites/{FIRST + 99}/', page(reel(*both))),
    'highlight': read('highlights/456/', page(reel(*both, id='highlight:456', title='Best'))),
    'subscribers': read('kites/', page(reel(item(1, is_exclusive_content=True)))),
    'silent account': read('kites/', page(reel(item(1)), owner=None)),
    'silent story': read('kites/', page(reel(silent))),
    'private': read('kites/', page(reel(item(1)), owner={**OPEN, 'is_private': True})),
    'ended': read('kites/', page()),
    'sign-in page': read('kites/', '', HOME + '/accounts/login/?next=x'),
    'sign-in ended': read('kites/', page(), is_signed_in=False),
    'check': read('kites/', '', HOME + '/challenge/?next=x'),
    'changed page': read('kites/', '<html></html>'),
}))
`

const video = (availability: string | null = 'public') => ['video', 'Video by kites', availability]
const photo = ['photo', 'Photo by kites', 'public']
const TITLE = 'Story by kites'
const SIGN_IN = 'You need to log in to access this content'

run('reads the videos and photos of a story from its page, with one request', () => {
  expect(withYtDlp(CHECK, READ_STORIES, SAY_PUBLIC, 'broken')).toEqual({
    story: [TITLE, video(), photo, video('private')],
    connection: [TITLE, video()],
    'only photos': [TITLE, photo],
    'one video': video(),
    'one photo': photo,
    'one that ended': 'This story has ended',
    highlight: ['Best', video(), photo],
    subscribers: [TITLE, video('private')],
    'silent account': [TITLE, video(null)],
    'silent story': [TITLE, video(null)],
    private: 'This account is private',
    ended: 'This story has ended',
    'sign-in page': SIGN_IN,
    'sign-in ended': SIGN_IN,
    check: 'Instagram wants a check of this account',
    'changed page': 'Unable to extract the stories from their page',
  })
})

run('leaves the stories to yt-dlp as soon as that is repaired', () => {
  expect(withYtDlp(CHECK, READ_STORIES, SAY_PUBLIC, 'repaired')).toEqual(['own reader'])
})
