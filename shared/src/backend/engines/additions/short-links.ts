/**
 * What the Share buttons of the sites make. Only the site knows which video it means. Python uses the
 * same pattern, see below.
 */
const SHORT_LINK = String.raw`https://(?:v[mt]\.tiktok\.com/|www\.tiktok\.com/t/|fb\.watch/|www\.facebook\.com/share/|www\.instagram\.com/share/|t\.co/|v\.redd\.it/|www\.reddit\.com/(?!comments/)|pin\.it/|on\.soundcloud\.com/|t\.snapchat\.com/|www\.snapchat\.com/t/|lnkd\.in/)`
const PATTERN = new RegExp(`^${SHORT_LINK}`)
export const isShortLink = (link: string): boolean => PATTERN.test(link)

/** The name of the reader below, for yt-dlp's list of those that may be used. */
export const SHORT_LINKS_READER = 'grabmux:short'

/**
 * Short links are followed by Grabmux itself, one step after the other, until there is an address that
 * yt-dlp's own reader for the site knows. Every step has to stay on the addresses of that site, and is
 * asked with https and without cookies.
 */
export const SHORT_LINKS = String.raw`
import re
import urllib.parse
import urllib.request

from yt_dlp.cookies import YoutubeDLCookieJar
from yt_dlp.extractor.common import InfoExtractor
from yt_dlp.networking import Request
from yt_dlp.networking._urllib import UrllibRH
from yt_dlp.networking.exceptions import HTTPError, RequestError
from yt_dlp.utils import ExtractorError
from yt_dlp.utils.networking import std_headers

LEADS_AWAY = 'This short link leads to no video of its site'
MOST_STEPS = 5
SECONDS = 20

# Where the short links of a site may lead.
PLACES = [re.compile(one + '$', re.I) for one in (
    r'((www|m|vm|vt)\.)?tiktok\.com',
    r'(([\w-]+\.)?facebook\.com|fb\.watch)',
    r'(www\.)?instagram\.com',
    r'(t\.co|((www|m|mobile)\.)?(x|twitter)\.com)',
    r'(([\w-]+\.)?reddit\.com|([\w-]+\.)?redd\.it)',
    r'(([\w-]+\.)?pinterest\.([a-z]{2,3}|com?\.[a-z]{2})|pin\.it)',
    r'([\w-]+\.)?soundcloud\.com',
    r'([\w-]+\.)?snapchat\.com',
    r'(([\w-]+\.)?linkedin\.com|lnkd\.in)',
)]
# A page that asks for a sign-in, or warns, says where it would go on.
GOES_ON = ('next', 'sessionRedirect', 'unsafe_link')
ASKS_FOR_SIGN_IN = re.compile(r'/(login|authwall|uas/login|checkpoint)\b', re.I)


class GrabmuxOneStepRH(UrllibRH):
    """Asks one address, and tells where it leads without going there."""

    def _create_instance(self, *args, **kwargs):
        opener = super()._create_instance(*args, **kwargs)
        for handler in opener.handlers:
            if isinstance(handler, urllib.request.HTTPRedirectHandler):
                handler.redirect_request = lambda *_: None
        return opener


class GrabmuxShortIE(InfoExtractor):
    IE_NAME = '${SHORT_LINKS_READER}'
    _VALID_URL = r'${SHORT_LINK}(?P<id>[^?#]+)'

    def _clean(self, address, places):
        """The address with https, if it is one of this site."""
        parts = urllib.parse.urlsplit(address)
        try:
            is_usual = parts.port in (None, 80, 443) and not parts.username and not parts.password
        except ValueError:
            is_usual = False
        if not is_usual or parts.scheme not in ('http', 'https') or not places.match(parts.hostname or ''):
            raise ExtractorError(LEADS_AWAY, expected=True)
        return urllib.parse.urlunsplit(('https', parts.hostname, parts.path or '/', parts.query, ''))

    def _is_video(self, address):
        return any(
            reader.suitable(address) for reader in self._downloader._ies.values()
            if reader.ie_key() not in ('Generic', self.ie_key()))

    def _ask(self, director, address):
        """Answers with the address to which this one leads."""
        # Others get a page with a script from X in place of an answer.
        agent = 'curl' if urllib.parse.urlsplit(address).hostname == 't.co' else std_headers['User-Agent']
        request = Request(address, headers={'User-Agent': agent}, extensions={
            'cookiejar': YoutubeDLCookieJar(), 'timeout': SECONDS})
        try:
            director.send(request).close()
        except HTTPError as error:
            error.close()
            place = error.response.headers.get('Location')
            if error.status in (301, 302, 303, 307, 308) and place:
                return urllib.parse.urljoin(address, place)
            raise ExtractorError(f'Unable to download webpage: {error}', cause=error, expected=True) from error
        except RequestError as error:
            raise ExtractorError(f'Unable to download webpage: {error}', cause=error, expected=True) from error
        raise ExtractorError(LEADS_AWAY, expected=True)

    def _real_extract(self, url):
        from yt_dlp_plugins.postprocessor.only_public import only_public_connections

        places = next(one for one in PLACES if one.match(urllib.parse.urlsplit(url).hostname))
        address = self._clean(url, places)
        director = self._downloader.build_request_director([GrabmuxOneStepRH])
        try:
            with only_public_connections(self._downloader):
                for step in range(MOST_STEPS):
                    self.to_screen(f'Following the short link, step {step + 1}')
                    address = self._clean(self._ask(director, address), places)
                    asked = urllib.parse.parse_qs(urllib.parse.urlsplit(address).query)
                    further = next((asked[name][0] for name in GOES_ON if name in asked), None)
                    if further and not self._is_video(address):
                        address = self._clean(urllib.parse.urljoin(address, further), places)
                    if self._is_video(address):
                        self.to_screen(f'It leads to {address}')
                        return self.url_result(address)
                    if ASKS_FOR_SIGN_IN.search(urllib.parse.urlsplit(address).path):
                        raise ExtractorError('Log in to continue', expected=True)
        finally:
            director.close()
        raise ExtractorError(LEADS_AWAY, expected=True)
`.trimStart()
