import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { SAY_PUBLIC } from '@shared/backend/engines/say-public'

// The real yt-dlp with made-up answers of the sites. None of them is contacted.
const assets = join(__dirname, '../../engine/assets/common')
const name = existsSync(assets)
  ? readdirSync(assets).find((file) => /^yt-dlp/.test(file))
  : undefined
const run = name ? it : it.skip

const CHECK = `
import json, sys
import inspect
sys.path.insert(0, sys.argv[1])
from yt_dlp.extractor.facebook import FacebookIE

# Its pages are too large to make up, so only their reading is replaced.
source = inspect.getsource(FacebookIE._extract_from_url)
assert 'self._download_webpage(' in source
FacebookIE._extract_from_url = lambda self, url, video_id: {'page': self._download_webpage(url, video_id)}
exec(sys.argv[2])
from yt_dlp import YoutubeDL
from yt_dlp.extractor.instagram import InstagramIE
from yt_dlp.extractor.tiktok import TikTokIE

ydl = YoutubeDL({'quiet': True})
answers = {}

def note(name, info):
    answers[name] = info.get('availability')

def product(**user):
    media = {'pk': '3000000000000000000', 'video_versions': [{'url': 'https://x.example/v', 'width': 1, 'height': 1}]}
    return {**media, 'user': {'username': 'kites', **user}}

instagram = InstagramIE(ydl)
note('instagram public', instagram._extract_product(product(is_private=False), get_comments=False))
note('instagram private', instagram._extract_product([product(is_private=True)], get_comments=False))
note('instagram silent', instagram._extract_product(product(), get_comments=False))
post = {**product(is_private=True), 'carousel_media': [product()]}
note('instagram private post', instagram._extract_product(post, get_comments=False))

tiktok = TikTokIE(ydl)
def clip(author=False, **video):
    detail = {'desc': 'Kites', 'author': {'privateAccount': author}, 'video': {'duration': 3}, **video}
    return tiktok._parse_aweme_video_web(detail, 'https://www.tiktok.com/@a/video/1', '1')
note('tiktok public', clip(privateItem=False, forFriend=False, secret=False))
note('tiktok private', clip(privateItem=True))
note('tiktok friends', clip(privateItem=False, forFriend=True))
note('tiktok private account', clip(privateItem=False, author=True))
note('tiktok silent', clip())

facebook = FacebookIE(ydl)
def page(*names):
    text = ''.join('{"privacy_scope":{"icon_image":{"name":"%s"},"description":"x"}}' % one for one in names)
    FacebookIE._download_webpage = lambda *args, **kwargs: text
    return facebook._extract_from_url('https://www.facebook.com/reel/1', '1')
note('facebook public', page('everyone', 'everyone'))
note('facebook mixed', page('everyone', 'friends'))
note('facebook silent', page())

from yt_dlp.extractor.instagram import InstagramStoryIE
owner = {'pk': '7', 'username': 'kites', 'is_private': False}
def story(number, *items):
    InstagramStoryIE._download_webpage = lambda *args, **kwargs: '{"user":{"pk":"7"}}'
    InstagramStoryIE._download_json = lambda *args, **kwargs: {'reels': {'7': {'user': owner, 'items': items}}}
    return InstagramStoryIE(YoutubeDL({'quiet': True, 'noplaylist': True}))._real_extract(
        'https://www.instagram.com/stories/kites/' + number)
photo = {'pk': '3000000000000000001'}
friends = {**product(), 'audience': 'besties'}
said = story('', product(), photo, friends)
answers['story'] = [[one['availability'] for one in said['entries']], said['grabmux_photos']]
answers['story that is a photo'] = story('3000000000000000001', product(), photo)

from yt_dlp.extractor.reddit import RedditIE
from yt_dlp.extractor.twitter import TwitterIE

def account(**said):
    return {'core': {'user_results': {'result': {'legacy': {'name': 'Kites', **said}}}}}
def tweet(said, quoted=None):
    result = {'__typename': 'Tweet', **account(**said), 'legacy': {'full_text': 'Kites'}}
    if quoted is not None:
        result['quoted_status_result'] = {'result': {**account(**quoted), 'legacy': {}}}
    TwitterIE._call_graphql_api = lambda *args, **kwargs: {'tweetResult': {'result': result}}
    return TwitterIE(quiet)._real_extract('https://x.com/i/status/1900000000000000001')
quiet = YoutubeDL({'quiet': True, 'no_warnings': True, 'ignore_no_formats_error': True})
note('x public', tweet({'protected': False}))
note('x protected', tweet({'protected': True}))
note('x silent', tweet({}))
note('x quotes a protected one', tweet({'protected': False}, {'protected': True}))

def reddit(**said):
    post = {'url': 'https://v.redd.it/kite', 'title': 'Kites', **said}
    RedditIE._download_json = lambda *args, **kwargs: [{'data': {'children': [{'data': post}]}}]
    RedditIE._request_webpage = lambda *args, **kwargs: None
    return RedditIE(quiet)._real_extract('https://www.reddit.com/comments/1kite01/')
note('reddit public', reddit(subreddit_type='public'))
note('reddit restricted', reddit(subreddit_type='restricted'))
note('reddit private', reddit(subreddit_type='private'))
note('reddit silent', reddit())
print(json.dumps(answers))
`

run('says for each site whether everyone can see a video, or nothing', () => {
  const output = execFileSync('/usr/bin/python3', ['-c', CHECK, join(assets, name!), SAY_PUBLIC], {
    encoding: 'utf8',
  })
  expect(JSON.parse(output.trim().split('\n').at(-1)!)).toEqual({
    'instagram public': 'public',
    'instagram private': 'private',
    'instagram silent': null,
    'instagram private post': 'private',
    'tiktok public': 'public',
    'tiktok private': 'private',
    'tiktok friends': 'private',
    'tiktok private account': 'private',
    'tiktok silent': null,
    'facebook public': 'public',
    'facebook mixed': 'private',
    'facebook silent': null,
    'x public': 'public',
    'x protected': 'private',
    'x silent': null,
    'x quotes a protected one': 'private',
    'reddit public': 'public',
    'reddit restricted': 'public',
    'reddit private': 'private',
    'reddit silent': null,
    story: [['public', 'private'], 1],
    'story that is a photo': null,
  })
})
