/**
 * Reads the pages of Snapchat and LinkedIn, whose facts yt-dlp does not find or leaves out: Snapchat changed
 * its pages, and LinkedIn has several addresses for one post. Both pages tell search engines about
 * their video, which is read here. yt-dlp does not know Threads, whose posts are read here too. It also
 * leaves out what people on Bluesky show only to those with an account.
 */
export const POST_SITES = String.raw`
import contextlib
import re

from yt_dlp.extractor.common import InfoExtractor
from yt_dlp.utils import ExtractorError, extract_attributes, float_or_none, int_or_none, url_or_none

NO_VIDEO = 'There is no video in this post'
FOR_ACCOUNTS = 'This is shown only to people who are logged in'
GONE = 'This video is not available'


def facts_in(self, webpage, video_id):
    """What the page tells search engines about its video."""
    for one in self._yield_json_ld(webpage, video_id, fatal=False):
        if one.get('@type') == 'VideoObject':
            facts = self._json_ld(one, video_id, expected_type='VideoObject')
            return {**facts, 'uploader': (one.get('creator') or {}).get('name')}
    return {}


class GrabmuxSpotlightIE(InfoExtractor):
    IE_NAME = 'snapchat:spotlight'
    _VALID_URL = r'https?://(?:www\.)?snapchat\.com/(?:@[\w.-]+/)?spotlight/(?P<id>[\w-]+)'

    def _real_extract(self, url):
        video_id = self._match_id(url)
        page = f'https://www.snapchat.com/spotlight/{video_id}'
        facts = facts_in(self, self._download_webpage(page, video_id), video_id)
        if not facts.get('url'):
            raise ExtractorError(NO_VIDEO, expected=True)
        file = {'format_id': 'mp4', 'ext': 'mp4', **{name: facts.pop(name, None) for name in ('url', 'width', 'height')}}
        return {**facts, 'id': video_id, 'webpage_url': page, 'formats': [file]}


class GrabmuxLinkedInIE(InfoExtractor):
    IE_NAME = 'linkedin:post'
    _VALID_URL = r'''(?x)https?://(?:www\.)?linkedin\.com/(?:feed/update/urn:li:|posts/[^/?#]+-)
        (?P<kind>activity|ugcPost|share)[:-](?P<id>\d+)'''

    def _formats(self, player, facts):
        shape = float_or_none(player.get('data-aspect-ratio')) or 1
        for source in self._parse_json(player['data-sources'], None):
            # Only the address names the size, and it is wrong for upright videos.
            size = int_or_none(self._search_regex(r'/mp4-(\d+)p-', source['src'], 'size', default=None))
            is_named = size and shape >= 1
            yield {
                'format_id': f'{size}p' if size else None,
                'url': source['src'],
                'ext': 'mp4',
                'tbr': float_or_none(source.get('data-bitrate'), scale=1000),
                'width': round(size * shape) if is_named else facts.get('width'),
                'height': size if is_named else facts.get('height'),
            }

    def _real_extract(self, url):
        kind, video_id = self._match_valid_url(url).group('kind', 'id')
        page = f'https://www.linkedin.com/feed/update/urn:li:{kind}:{video_id}'
        webpage = self._download_webpage(page, video_id)
        player = extract_attributes(self._search_regex(r'(<video[^>]+>)', webpage, 'video', default='<a>'))
        if not player.get('data-sources'):
            # Without a sign-in, the page of some posts is empty. That of any other post tells what it is.
            is_shown = any(self._yield_json_ld(webpage, video_id, fatal=False))
            raise ExtractorError(NO_VIDEO if is_shown else FOR_ACCOUNTS, expected=True)
        facts = facts_in(self, webpage, video_id)
        captions = url_or_none(player.get('data-captions-url'))
        return {
            **{name: fact for name, fact in facts.items() if name not in ('url', 'ext', 'width', 'height')},
            'id': video_id,
            'title': facts.get('title') or self._html_extract_title(webpage),
            'webpage_url': page,
            'formats': list(self._formats(player, facts)),
            'subtitles': {'en': [{'url': captions, 'ext': 'vtt'}]} if captions else {},
        }


class GrabmuxThreadsIE(InfoExtractor):
    IE_NAME = 'threads:post'
    _VALID_URL = r'https?://(?:www\.)?threads\.(?:com|net)/(?:@[\w.-]+/post|t)/(?P<id>[\w-]+)'

    def _find(self, webpage, code):
        """The post stands somewhere in the data of its page, which also has other posts that Threads recommends."""
        for block in re.findall(r'(?s)<script type="application/json"[^>]*>(.+?)</script>', webpage):
            rest = [self._parse_json(block, code, fatal=False)] if f'"{code}"' in block else []
            while rest:
                one = rest.pop()
                if isinstance(one, dict):
                    if one.get('code') == code and 'media_type' in one:
                        return one
                    rest.extend(one.values())
                elif isinstance(one, list):
                    rest.extend(one)

    def _part(self, part, name):
        pictures = (part.get('image_versions2') or {}).get('candidates') or []
        return {
            'id': name,
            'formats': [
                {'format_id': str(file.get('type')), 'ext': 'mp4', **{key: file.get(key) for key in ('url', 'width', 'height')}}
                for file in part.get('video_versions') or []
            ],
            'thumbnails': [{key: one.get(key) for key in ('url', 'width', 'height')} for one in pictures],
        }

    def _real_extract(self, url):
        code = self._match_id(url)
        # Only an address with an account says that a post is gone. Threads puts the right account into it.
        webpage, answer = self._download_webpage_handle(f'https://www.threads.com/@_/post/{code}', code)
        post = self._find(webpage, code)
        if not post:
            raise ExtractorError(GONE if 'error=invalid_post' in answer.url else FOR_ACCOUNTS, expected=True)
        quoted = ((post.get('text_post_app_info') or {}).get('share_info') or {}).get('quoted_post')
        for one in (post, quoted or {}):
            parts = one.get('carousel_media') or [one]
            if not any(part.get('video_versions') for part in parts):
                continue
            user = one.get('user') or {}
            facts = {
                'description': (one.get('caption') or {}).get('text'),
                'uploader': user.get('full_name') or user.get('username'),
                'timestamp': int_or_none(one.get('taken_at')),
                'webpage_url': f'https://www.threads.com/t/{code}',
            }
            if len(parts) == 1:
                return {**self._part(parts[0], code), **facts}
            entries = [{**self._part(part, f'{code}-{place}'), **facts} for place, part in enumerate(parts, 1)]
            return {**self.playlist_result(entries, code), **facts}
        raise ExtractorError(NO_VIDEO, expected=True)


def bluesky():
    from yt_dlp.extractor.bluesky import BlueskyIE

    # Someone on Bluesky can ask that only people with an account see their posts. The answer has them anyway.
    def is_shy(post):
        labels = (post.get('author') or {}).get('labels') or []
        return any(label.get('val') == '!no-unauthenticated' for label in labels)

    plain_post, plain_videos = BlueskyIE._extract_post, BlueskyIE._extract_videos

    def _extract_post(self, handle, post_id):
        post = plain_post(self, handle, post_id)
        if is_shy(post):
            raise ExtractorError(FOR_ACCOUNTS, expected=True)
        return post

    def _extract_videos(self, root, *args, **kwargs):
        return [] if is_shy(root) else plain_videos(self, root, *args, **kwargs)

    BlueskyIE._extract_post, BlueskyIE._extract_videos = _extract_post, _extract_videos


with contextlib.suppress(Exception):
    bluesky()
`.trimStart()
