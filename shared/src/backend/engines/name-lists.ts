/**
 * yt-dlp asks Dailymotion and the showcases of Vimeo only for the addresses of the videos in a list, so
 * nobody could tell them apart. This file asks for their titles, lengths and dates in the same request.
 * It changes nothing else. If a new yt-dlp works in another way, the lists have no titles, as without it.
 */
export const NAME_LISTS = `
import contextlib
import functools

FACTS = 'title duration createdAt isPrivate isPasswordProtected thumbnail: thumbnailURL(size: "x240")'


def day_of(date):
    return date[:10].replace('-', '') if isinstance(date, str) and len(date) >= 10 else None


def dailymotion():
    from yt_dlp.extractor.dailymotion import DailymotionPlaylistBaseIE, DailymotionPlaylistIE, DailymotionUserIE

    plain_page = DailymotionPlaylistBaseIE._fetch_page
    plain_list = DailymotionPlaylistBaseIE._real_extract

    def _fetch_page(self, playlist_id, page):
        facts, call = {}, self._call_api

        def with_facts(kind, xid, fields, *args, **kwargs):
            answer = call(kind, xid, fields.replace('xid', 'xid ' + FACTS, 1), *args, **kwargs)
            for edge in answer['videos']['edges']:
                facts[edge['node']['xid']] = edge['node']
            return answer
        self._call_api = with_facts
        try:
            entries = list(plain_page(self, playlist_id, page))
        finally:
            del self._call_api
        for entry in entries:
            with contextlib.suppress(Exception):
                node = facts[entry['id']]
                entry.update({
                    'title': node['title'],
                    'duration': node['duration'],
                    'upload_date': day_of(node['createdAt']),
                    'thumbnails': [{'url': node['thumbnail'], 'width': 320}] if node['thumbnail'] else None,
                    'availability': ('private' if node['isPrivate'] else
                                     'needs_auth' if node['isPasswordProtected'] else 'public'),
                })
        yield from entries

    def _real_extract(self, url):
        info = plain_list(self, url)
        name = 'displayName' if self._OBJECT_TYPE == 'channel' else 'name'
        with contextlib.suppress(Exception):
            info['title'] = self._call_api(self._OBJECT_TYPE, info['id'], name, 'Downloading the name')[name]
        return info

    # A search has pages of its own.
    for one in (DailymotionPlaylistIE, DailymotionUserIE):
        one._fetch_page, one._real_extract = _fetch_page, _real_extract


def vimeo():
    from yt_dlp.extractor.vimeo import VimeoAlbumIE

    plain_page = VimeoAlbumIE._fetch_page

    @functools.wraps(plain_page)
    def _fetch_page(self, *args):
        facts, load = {}, self._download_json

        def with_facts(url, *args, **kwargs):
            query = kwargs.get('query')
            is_list = isinstance(query, dict) and query.get('fields') == 'link,uri'
            if is_list:
                kwargs['query'] = {**query, 'fields': 'link,uri,name,duration,release_time,privacy.view'}
            answer = load(url, *args, **kwargs)
            if is_list:
                facts.update({video.get('link'): video for video in answer['data']})
            return answer
        self._download_json = with_facts
        try:
            entries = list(plain_page(self, *args))
        finally:
            del self._download_json
        for entry in entries:
            with contextlib.suppress(Exception):
                video = facts[entry['url']]
                entry.update({
                    'title': video['name'],
                    'duration': video['duration'],
                    'upload_date': day_of(video['release_time']),
                    'availability': 'needs_auth' if video['privacy']['view'] == 'password' else None,
                })
        yield from entries
    VimeoAlbumIE._fetch_page = _fetch_page


for name_list in (dailymotion, vimeo):
    with contextlib.suppress(Exception):
        name_list()
`.trimStart()
