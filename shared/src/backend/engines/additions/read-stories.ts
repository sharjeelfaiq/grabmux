/**
 * Since September 2026, Instagram answers yt-dlp's request for a story with an error, also to people who
 * are signed in, and yt-dlp then says that a sign-in is missing. The page of the story has everything
 * too, so this file reads it from there. It asks for that page once, and for nothing else.
 *
 * As soon as yt-dlp does not send the old request any more, its own reader is used again. Then this file
 * can go, see docs/maintenance.md.
 */
export const READ_STORIES = `
import contextlib
import json
import re
import urllib.parse

OLD_REQUEST = '/feed/reels_media/?reel_ids='
# What Instagram opens in place of the story when it doubts the account.
CHECKS = re.compile(r'/(challenge|checkpoint|accounts/(suspended|disabled|confirm_\\w+))(/|$)')
# Both are for paying subscribers, and the first word is what Instagram says of close friends.
AUDIENCE = 'audience'
FOR_SUBSCRIBERS = ('is_exclusive_content', 'exclusive_content_info')


def everything(answer):
    """Every object in the answer, wherever it is."""
    if isinstance(answer, dict):
        yield answer
    if isinstance(answer, (dict, list)):
        for value in (answer.values() if isinstance(answer, dict) else answer):
            yield from everything(value)


def objects_on(page):
    for text in re.findall(r'<script\\b[^>]*\\bapplication/json\\b[^>]*>(.*?)</script>', page, re.DOTALL):
        with contextlib.suppress(ValueError):
            yield from everything(json.loads(text))


def reels_in(objects):
    """The stories on the page, or None if it has no place for them."""
    reels, has_place = [], False
    for one in objects:
        for name, value in one.items():
            if not name.startswith('xdt_api__v1__feed__reels_media'):
                continue
            has_place = True
            if isinstance(value, dict):
                reels += value.get('reels_media') or []
                reels += [edge.get('node') for edge in value.get('edges') or [] if isinstance(edge, dict)]
    return [one for one in reels if isinstance(one, dict)] if has_place else None


def stories():
    from yt_dlp.extractor.instagram import InstagramStoryIE, _pk_to_id
    from yt_dlp.utils import ExtractorError

    texts = [one for one in InstagramStoryIE._real_extract.__code__.co_consts if isinstance(one, str)]
    if not any(OLD_REQUEST in one for one in texts):
        return

    def stop(reason):
        raise ExtractorError(reason, expected=True)

    def _real_extract(self, url):
        account, number = self._match_valid_url(url).group('user', 'id')
        is_highlight = account == 'highlights'
        if is_highlight and not number:
            stop('Input URL is missing a highlight ID')
        page, answer = self._download_webpage_handle(
            url, number or account, impersonate=self._can_impersonate and self._is_web_app)
        if CHECKS.search(urllib.parse.urlparse(answer.url).path):
            stop('Instagram wants a check of this account')
        # Instagram takes back the cookie of a sign-in that has ended.
        if self._is_login_redirect(answer.url) or not self._is_logged_in:
            stop('You need to log in to access this content')

        objects = list(objects_on(page))
        reels = reels_in(objects)
        if reels is None:
            if '"USER_ID":"0"' in page:
                stop('You need to log in to access this content')
            stop('Unable to extract the stories from their page')

        def is_wanted(reel):
            if is_highlight:
                return str(reel.get('id')).rpartition(':')[2] == number
            # The page also has stories of other accounts, which would come next.
            return str((reel.get('user') or {}).get('username')).lower() == account.lower()
        reel = next((one for one in reels if is_wanted(one)), {})
        owner = reel.get('user') or {}
        name = owner.get('username') or account
        said = [one['is_private'] for one in objects
                if one.get('username') == name and isinstance(one.get('is_private'), bool)]
        if any(said):
            stop('This account is private')
        if said:
            owner = {**owner, 'is_private': False}

        def read(item):
            info = self._extract_product({**item, 'user': {**(item.get('user') or {}), **owner}})
            if any(item.get(one) for one in FOR_SUBSCRIBERS):
                info['availability'] = 'private'
            elif AUDIENCE not in item:
                # Then nobody knows who may see it.
                info['availability'] = None
            return info
        items = [one for one in reel.get('items') or [] if isinstance(one, dict) and one.get('pk')]
        if number and not is_highlight and not self._yes_playlist(account, number):
            items = [one for one in items if str(one['pk']).partition('_')[0] == number]
            if items:
                return read(items[0])
        if not items:
            stop('This story has ended')
        return self.playlist_result(
            [read(one) for one in items], playlist_id=number,
            playlist_title=reel.get('title') or f'Story by {name}')

    InstagramStoryIE._real_extract = _real_extract


with contextlib.suppress(Exception):
    stories()
`.trimStart()
