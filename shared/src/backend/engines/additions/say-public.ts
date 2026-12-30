/**
 * Someone who is signed in may be shown videos that are not for everyone, and Grabmux saves public ones
 * only. yt-dlp does not pass on what these sites say about that, so this file adds it. It changes
 * nothing else, asks the sites for nothing, and never opens anything. A video about which a site says
 * nothing stays without an answer, and Grabmux then leaves it out.
 */
export const SAY_PUBLIC = `
import contextlib
import functools
import re


def add_answer(owner, name, answer):
    before = getattr(owner, name)

    @functools.wraps(before)
    def wrapped(self, *args, **kwargs):
        info = before(self, *args, **kwargs)
        is_public = None
        with contextlib.suppress(Exception):
            is_public = answer(args[0])
        if isinstance(info, dict):
            info['availability'] = {True: 'public', False: 'private'}.get(is_public)
        return info
    setattr(owner, name, wrapped)


def instagram():
    from yt_dlp.extractor.instagram import InstagramBaseIE, InstagramStoryIE, _pk_to_id

    def answer(product):
        product = product[0] if isinstance(product, list) else product
        is_private = product['user']['is_private']
        # A story can be for close friends only.
        if product.get('audience') not in (None, 'default'):
            return False
        return not is_private if isinstance(is_private, bool) else None
    add_answer(InstagramBaseIE, '_extract_product', answer)

    # yt-dlp leaves out the photos of a story without a word. This gives them back, each at its place.
    before = InstagramStoryIE._real_extract

    @functools.wraps(before)
    def wrapped(self, url):
        seen = []
        extract = self._extract_product

        def keep(*args, **kwargs):
            info = extract(*args, **kwargs)
            if not info.get('formats') and info.get('thumbnails'):
                info['grabmux_photo'] = True
                info['title'] = re.sub('^Video by ', 'Photo by ', info.get('title') or 'Photo')
            seen.append(info)
            return info
        self._extract_product = keep
        try:
            info = before(self, url)
        finally:
            del self._extract_product
        if info is None:
            number = _pk_to_id(url.rstrip('/').rpartition('/')[2])
            return next((one for one in seen if one.get('grabmux_photo') and one['id'] == number), None)
        if info.get('_type') == 'playlist':
            videos = {one['id']: one for one in info.get('entries') or []}
            info['entries'] = [videos.get(one['id'], one) for one in seen
                               if one['id'] in videos or one.get('grabmux_photo')]
        return info
    InstagramStoryIE._real_extract = wrapped


def tiktok():
    from yt_dlp.extractor.tiktok import TikTokBaseIE

    def answer(video):
        said = [video['privateItem'], video.get('forFriend', False),
                video.get('secret', False), video['author']['privateAccount']]
        return not any(said) if all(isinstance(one, bool) for one in said) else None
    add_answer(TikTokBaseIE, '_parse_aweme_video_web', answer)


def facebook():
    from yt_dlp.extractor.facebook import FacebookIE

    before = FacebookIE._extract_from_url

    # The page can show other videos too. Only if everything on it is for everyone, this one is.
    # record-live.ts looks at the same page, so its way to load it is given back.
    @functools.wraps(before)
    def wrapped(self, *args, **kwargs):
        pages = []
        load, earlier = self._download_webpage, vars(self).get('_download_webpage')

        def download(*args, **kwargs):
            page = load(*args, **kwargs)
            pages.append(page or '')
            return page
        self._download_webpage = download
        try:
            info = before(self, *args, **kwargs)
        finally:
            del self._download_webpage
            if earlier:
                self._download_webpage = earlier
        said = re.findall(r'"privacy_scope":\\{[^{}]*"icon_image":\\{[^{}]*"name":"([\\w-]+)"', ''.join(pages))
        if isinstance(info, dict):
            is_public = all(one == 'everyone' for one in said) if said else None
            info['availability'] = {True: 'public', False: 'private'}.get(is_public)
        return info
    FacebookIE._extract_from_url = wrapped



def found(answer, name):
    """Every value with this name, wherever it is in the answer."""
    if isinstance(answer, dict):
        for key, value in answer.items():
            if key == name:
                yield value
            yield from found(value, name)
    elif isinstance(answer, list):
        for value in answer:
            yield from found(value, name)


# An answer can also have other posts, like one that is quoted. All of them have to be for everyone.
def add_answer_from(owner, loader, name, open_values):
    before = owner._real_extract

    @functools.wraps(before)
    def wrapped(self, url):
        said = []
        load, earlier = getattr(self, loader), vars(self).get(loader)

        def loading(*args, **kwargs):
            loaded = load(*args, **kwargs)
            said.extend(found(loaded, name))
            return loaded
        setattr(self, loader, loading)
        try:
            info = before(self, url)
        finally:
            delattr(self, loader)
            if earlier:
                setattr(self, loader, earlier)
        if isinstance(info, dict):
            is_public = all(one in open_values for one in said) if said else None
            info['availability'] = {True: 'public', False: 'private'}.get(is_public)
        return info
    owner._real_extract = wrapped


def x():
    from yt_dlp.extractor.twitter import TwitterIE
    add_answer_from(TwitterIE, '_call_graphql_api', 'protected', (False,))


def reddit():
    from yt_dlp.extractor.reddit import RedditIE
    # In a restricted community everyone can read, and some can write.
    add_answer_from(RedditIE, '_download_json', 'subreddit_type', ('public', 'restricted', 'archived', 'user'))


for add in (instagram, tiktok, facebook, x, reddit):
    with contextlib.suppress(Exception):
        add()
`.trimStart()
