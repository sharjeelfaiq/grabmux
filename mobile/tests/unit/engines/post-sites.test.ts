import { POST_SITES } from '@shared/backend/engines/additions/post-sites'
import { hasYtDlp, withYtDlp } from '../../yt-dlp-code'

// The real yt-dlp with made-up pages. None of the sites is contacted.
const run = hasYtDlp ? it : it.skip

const CHECK = `
import json, sys
sys.path.insert(0, sys.argv[1])
found = {}
exec(sys.argv[2], found)
from yt_dlp import YoutubeDL
from yt_dlp.extractor.bluesky import BlueskyIE
from yt_dlp.utils import ExtractorError

def page(width, height, player=''):
    facts = {'@context': 'https://schema.org', '@type': 'VideoObject', 'name': 'Red kites', 'duration': 'PT8S',
             'uploadDate': '2026-10-08T22:29:30Z', 'creator': {'name': 'Kite Club'}, 'width': width, 'height': height,
             'contentUrl': 'https://cf-st.sc-cdn.net/d/kite.27'}
    return '<title>LinkedIn</title><script type="application/ld+json">' + json.dumps(facts) + '</script>' + player

def player(shape):
    source = {'src': 'https://dms.licdn.com/v2/mp4-720p-30fp/kite', 'type': 'video/mp4', 'data-bitrate': 142650}
    return '<video data-sources="' + json.dumps([source]).replace('"', '&quot;') + '" data-aspect-ratio="' + shape + '" data-captions-url="https://dms.licdn.com/kite.vtt">'

PAGES = {
    'https://www.snapchat.com/spotlight/W7_RedKite': page(540, 960),
    'https://www.snapchat.com/spotlight/W7_Gone': '<title>Snapchat</title>',
    'https://www.linkedin.com/feed/update/urn:li:activity:71': page(1280, 640, player('1.98')),
    'https://www.linkedin.com/feed/update/urn:li:ugcPost:72': page(540, 960, player('0.5625')),
    'https://www.linkedin.com/feed/update/urn:li:share:73': '<title>LinkedIn</title>',
    'https://www.linkedin.com/feed/update/urn:li:share:74': '<script type="application/ld+json">{"@type": "SocialMediaPosting"}</script>',
}
ydl = YoutubeDL({'quiet': True})

def read(name, link):
    ie = found[name](ydl)
    ie._download_webpage = lambda url, *args, **kwargs: PAGES[url]
    try:
        video = ie._real_extract(link)
    except ExtractorError as error:
        return error.orig_msg
    sizes = [(one['width'], one['height']) for one in video['formats']]
    return [video['id'], video['title'], video['uploader'], video['duration'], sizes, list(video.get('subtitles') or {})]

answers = [
    read('GrabmuxSpotlightIE', 'https://www.snapchat.com/@kiteclub/spotlight/W7_RedKite?share_id=1'),
    read('GrabmuxSpotlightIE', 'https://www.snapchat.com/spotlight/W7_Gone'),
    read('GrabmuxLinkedInIE', 'https://www.linkedin.com/feed/update/urn:li:activity:71'),
    read('GrabmuxLinkedInIE', 'https://www.linkedin.com/posts/kiteclub_red-kites-ugcPost-72-aB3d'),
    read('GrabmuxLinkedInIE', 'https://www.linkedin.com/feed/update/urn:li:share:73'),
    read('GrabmuxLinkedInIE', 'https://www.linkedin.com/feed/update/urn:li:share:74'),
]

def part(name, width=None):
    files = [{'type': 101, 'url': 'https://scontent.cdninstagram.com/' + name + '.mp4', 'width': width, 'height': 1280}]
    pictures = [{'url': 'https://scontent.cdninstagram.com/' + name + '.jpg', 'width': 720, 'height': 1280}]
    return {'media_type': 2 if width else 1, 'video_versions': files if width else None, 'image_versions2': {'candidates': pictures}}
def thread(code, more):
    return {'caption': {'text': 'Red kites'}, 'user': {'username': 'kite.club', 'full_name': 'Kite Club'}, 'taken_at': 1798700000, **more, 'code': code}
inner = {'text_post_app_info': {'share_info': {'quoted_post': thread('DkInner1', part('inner', 720))}}}
THREADS = {
    'DkOne001': thread('DkOne001', part('one', 720)),
    'DkMany01': thread('DkMany01', {**part('cover'), 'carousel_media': [part('photo'), part('first', 720), part('second', 1080)]}),
    'DkQuote1': thread('DkQuote1', {**part('photo'), **inner}),
    'DkPhoto1': thread('DkPhoto1', part('photo')),
}
class Answer:
    def __init__(self, url):
        self.url = url
def threads(link):
    ie = found['GrabmuxThreadsIE'](ydl)
    def answer(url, code):
        # Threads recommends other posts on the same page.
        posts = [thread('DkOther1', part('wrong', 720))] + ([THREADS[code]] if code in THREADS else [])
        data = '<script type="application/json" data-sjs>' + json.dumps({'require': [[{'posts': posts}]]}) + '</script>'
        return data, Answer('https://www.threads.com/?error=invalid_post' if code == 'DkGone01' else url)
    ie._download_webpage_handle = answer
    try:
        video = ie._real_extract(link)
    except ExtractorError as error:
        return error.orig_msg
    return [video['id'], video['uploader'], [[file['url'][34:] for file in one['formats']] for one in video.get('entries') or [video]]]
answers += [threads('https://www.threads.com/t/' + code) for code in [*THREADS, 'DkGone01', 'DkShy001']]

def account(name, *labels):
    return {'did': 'did:plc:' + name, 'handle': name, 'labels': [{'val': label} for label in labels]}
def quoted(author):
    return {'author': author, 'embeds': [{'external': {'uri': 'https://example.com/' + author['handle']}}]}
def post(author, other):
    return {'author': author, 'embed': {'record': quoted(other)}}

open_one, shy = account('open'), account('shy', '!no-unauthenticated')
posts = {'1': post(open_one, account('second')), '2': post(open_one, shy), '3': post(shy, open_one)}
BlueskyIE._download_json = lambda self, url, post_id, *args, **kwargs: {'thread': {'post': posts[post_id]}}
for post_id in posts:
    try:
        answers.append(BlueskyIE(ydl)._real_extract('https://bsky.app/profile/kites.example/post/' + post_id)['url'])
    except ExtractorError as error:
        answers.append(error.orig_msg)
print(json.dumps(answers))
`

run(
  'reads the pages of Snapchat, LinkedIn and Threads, and respects who asks for a sign-in on Bluesky',
  () => {
    expect(withYtDlp(CHECK, POST_SITES)).toEqual([
      ['W7_RedKite', 'Red kites', 'Kite Club', 8, [[540, 960]], []],
      'There is no video in this post',
      ['71', 'Red kites', 'Kite Club', 8, [[1426, 720]], ['en']],
      // The address says 720 for an upright video too, although it has 960.
      ['72', 'Red kites', 'Kite Club', 8, [[540, 960]], ['en']],
      'This is shown only to people who are logged in',
      'There is no video in this post',
      ['DkOne001', 'Kite Club', [['one.mp4']]],
      ['DkMany01', 'Kite Club', [[], ['first.mp4'], ['second.mp4']]],
      ['DkQuote1', 'Kite Club', [['inner.mp4']]],
      'There is no video in this post',
      'This video is not available',
      'This is shown only to people who are logged in',
      'https://example.com/second',
      'No video could be found in this post',
      'This is shown only to people who are logged in',
    ])
  },
)
