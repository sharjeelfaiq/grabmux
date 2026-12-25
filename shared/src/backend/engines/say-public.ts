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
    from yt_dlp.extractor.instagram import InstagramBaseIE

    def answer(product):
        product = product[0] if isinstance(product, list) else product
        is_private = product['user']['is_private']
        return not is_private if isinstance(is_private, bool) else None
    add_answer(InstagramBaseIE, '_extract_product', answer)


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
    @functools.wraps(before)
    def wrapped(self, *args, **kwargs):
        pages = []
        load = self._download_webpage

        def download(*args, **kwargs):
            page = load(*args, **kwargs)
            pages.append(page or '')
            return page
        self._download_webpage = download
        try:
            info = before(self, *args, **kwargs)
        finally:
            del self._download_webpage
        said = re.findall(r'"privacy_scope":\\{[^{}]*"icon_image":\\{[^{}]*"name":"([\\w-]+)"', ''.join(pages))
        if isinstance(info, dict):
            is_public = all(one == 'everyone' for one in said) if said else None
            info['availability'] = {True: 'public', False: 'private'}.get(is_public)
        return info
    FacebookIE._extract_from_url = wrapped


for add in (instagram, tiktok, facebook):
    with contextlib.suppress(Exception):
        add()
`.trimStart()
