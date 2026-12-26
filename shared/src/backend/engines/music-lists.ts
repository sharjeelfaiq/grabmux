/**
 * In the lists of SoundCloud and Mixcloud, yt-dlp gives only the addresses of the tracks, and of Bandcamp no
 * lengths. This file keeps more of the same answers, and asks SoundCloud for the names that a long set
 * leaves out. It also tells which tracks are played to guests only in part, or not at all.
 * It changes nothing else. If a new yt-dlp works in another way, the lists have no titles, as without it.
 */
export const MUSIC_LISTS = `
import contextlib


def with_facts(entries, facts, key):
    for entry in entries:
        with contextlib.suppress(Exception):
            entry.update({name: value for name, value in facts[entry[key]].items() if value})
        yield entry


def soundcloud():
    from yt_dlp.extractor.soundcloud import SoundcloudBaseIE, SoundcloudPagedPlaylistBaseIE, SoundcloudPlaylistBaseIE

    # More of them make an address that is too long.
    MOST = 50

    def fact_of(track):
        user = track.get('user') or {}
        # yt-dlp asks for every size of a picture, which takes long for a whole list.
        cover = track.get('artwork_url') or user.get('avatar_url') or ''
        return {
            'title': track.get('title'),
            'duration': (track.get('full_duration') or track.get('duration') or 0) / 1000,
            'channel': user.get('username'),
            'upload_date': (track.get('created_at') or '')[:10].replace('-', ''),
            'thumbnail': cover.replace('-large.', '-t300x300.'),
            # This is what SoundCloud calls a track that it plays to guests only in part.
            'availability': 'premium_only' if track.get('policy') == 'SNIP' else None,
            'url': track.get('permalink_url'),
        }

    plain_set = SoundcloudPlaylistBaseIE._extract_set

    # A set names only its first tracks. The others are asked for by their numbers, as the page does.
    def _extract_set(self, playlist, token=None):
        tracks = playlist.get('tracks') or []
        known = {str(track['id']): track for track in tracks if track.get('title')}
        with contextlib.suppress(Exception):
            others = [str(track['id']) for track in tracks if str(track['id']) not in known]
            for start in range(0, len(others), MOST):
                for track in self._call_api(
                        self._API_V2_BASE + 'tracks', str(playlist['id']), 'Downloading the names of the tracks',
                        query={'ids': ','.join(others[start:start + MOST])}, headers=self._HEADERS):
                    known[str(track['id'])] = track
        info = plain_set(self, playlist, token)
        facts = {name: fact_of(track) for name, track in known.items()}
        info['entries'] = list(with_facts(info['entries'], facts, 'id'))
        return info
    SoundcloudPlaylistBaseIE._extract_set = _extract_set

    plain_entries = SoundcloudPagedPlaylistBaseIE._entries

    def _entries(self, *args):
        facts, call = {}, self._call_api

        def with_answer(*args, **kwargs):
            answer = call(*args, **kwargs)
            with contextlib.suppress(Exception):
                for one in answer['collection']:
                    one = one.get('track') or one.get('playlist') or one
                    facts[str(one['id'])] = fact_of(one)
            return answer
        self._call_api = with_answer
        try:
            for entry in plain_entries(self, *args):
                yield from with_facts([entry], facts, 'id')
        finally:
            del self._call_api
    SoundcloudPagedPlaylistBaseIE._entries = _entries


def bandcamp():
    from yt_dlp.extractor.bandcamp import BandcampAlbumIE

    plain_album = BandcampAlbumIE._real_extract

    def _real_extract(self, url):
        kept, attributes = {}, self._extract_data_attr

        def with_album(webpage, *args, **kwargs):
            kept['album'], kept['page'] = attributes(webpage, *args, **kwargs), webpage
            return kept['album']
        self._extract_data_attr = with_album
        try:
            info = plain_album(self, url)
        finally:
            del self._extract_data_attr
        with contextlib.suppress(Exception):
            album = kept['album']
            info['uploader'] = album.get('artist')
            cover = self._og_search_thumbnail(kept['page'], default=None)
            facts = {str(track.get('track_id') or track.get('id')): {
                'duration': track['duration'],
                'thumbnail': cover,
                # Without a file, a track is played only to those who bought it.
                'availability': None if track.get('file') else 'premium_only',
            } for track in album['trackinfo']}
            info['entries'] = list(with_facts(info['entries'], facts, 'id'))
        return info
    BandcampAlbumIE._real_extract = _real_extract


def mixcloud():
    from yt_dlp.extractor.mixcloud import MixcloudPlaylistBaseIE, MixcloudPlaylistIE, MixcloudUserIE

    FACTS = 'name audioLength publishDate isExclusive picture(width: 320, height: 320) { url } owner { displayName username }'
    plain_list = MixcloudPlaylistBaseIE._real_extract

    def _real_extract(self, url):
        facts, call = {}, self._call_api

        def with_answer(kind, fields, *args):
            answer = call(kind, fields.replace('owner { username }', FACTS), *args)
            with contextlib.suppress(Exception):
                for part in answer.values():
                    for edge in part['edges'] if isinstance(part, dict) else ():
                        mix = self._get_cloudcast(edge['node'])
                        facts[mix['url']] = {
                            'title': mix['name'],
                            'duration': mix['audioLength'],
                            'channel': mix['owner']['displayName'],
                            'upload_date': (mix['publishDate'] or '')[:10].replace('-', ''),
                            'thumbnail': (mix.get('picture') or {}).get('url'),
                            'availability': 'premium_only' if mix['isExclusive'] else None,
                        }
            return answer
        self._call_api = with_answer
        try:
            info = plain_list(self, url)
        finally:
            del self._call_api
        info['entries'] = list(with_facts(info['entries'], facts, 'url'))
        return info
    for one in (MixcloudPlaylistIE, MixcloudUserIE):
        one._real_extract = _real_extract


for music_site in (soundcloud, bandcamp, mixcloud):
    with contextlib.suppress(Exception):
        music_site()
`.trimStart()
