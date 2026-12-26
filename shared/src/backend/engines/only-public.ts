/** The argument that switches the guard on. Without the file, yt-dlp does not know it and ends. */
export const ONLY_PUBLIC_ARGS = [
  ...['--use-postprocessor', 'GrabmuxOnlyPublic'],
  // FFmpeg would open its own connections, which nobody can check.
  ...['--downloader', 'm3u8:native', '--downloader', 'dash:native'],
]

/**
 * A part of the plugin in keep-player.ts for the sites that nobody tested. Any page can send yt-dlp
 * to any address, also with a forward. This lets it open public ones only, so no page can reach a
 * router or another device at home, or this device itself.
 *
 * It looks at every connection at the last moment, when the name has become a number. With a proxy, the
 * proxy finds the number, so then the names are checked. What does not use these connections is
 * switched off: FFmpeg, PhantomJS and the requests in the form of another browser.
 * classify-failure.ts knows the message.
 */
export const ONLY_PUBLIC = `
import contextlib
import http.client
import ipaddress
import re
import socket
import urllib.parse

from yt_dlp.postprocessor.common import PostProcessor
from yt_dlp.utils import ExtractorError

REFUSED = 'Grabmux opens only public addresses'
CHECKED = ('Urllib', 'Requests', 'Websockets')
AT_HOME = re.compile(r'(^|\\.)(local|lan|home|internal|intranet|localhost|localdomain|arpa)$', re.I)


def refuse(*args, **kwargs):
    raise OSError(REFUSED)


def is_public(number):
    try:
        address = ipaddress.ip_address(str(number).partition('%')[0])
    except ValueError:
        return False
    if address.version == 6:
        # Some networks pack the old form of a number into the new one.
        inner = address.ipv4_mapped or address.sixtofour
        if address in ipaddress.ip_network('64:ff9b::/96'):
            inner = ipaddress.ip_address(int(address) & 0xffffffff)
        if inner:
            address = inner
    return address.is_global and not address.is_multicast


def is_public_name(name):
    name = str(name or '').strip('[]').rstrip('.')
    if ':' in name or re.fullmatch(r'[\\dxa-f.]+', name, re.I) and not re.search(r'\\.[a-z]+$', name, re.I):
        return is_public(name)
    return '.' in name and not AT_HOME.search(name)


def places_of(proxies):
    """The numbers of the proxies that the user has chosen. They may be at home."""
    for proxy in proxies:
        address = urllib.parse.urlsplit(proxy if '://' in proxy else 'http://' + proxy)
        port = address.port or {'https': 443, 'http': 80}.get(address.scheme, 1080)
        for found in socket.getaddrinfo(address.hostname, port, 0, socket.SOCK_STREAM):
            yield found[4][0], port


@contextlib.contextmanager
def only_public_connections(ydl):
    """The same for a short time, for something that uses only sockets of Python."""
    before = socket.socket.connect, socket.socket.connect_ex
    watch_sockets(ydl)
    try:
        yield
    finally:
        socket.socket.connect, socket.socket.connect_ex = before


def watch_sockets(ydl):
    proxies = {proxy for proxy in ydl.proxies.values() if proxy and proxy != '__noproxy__'}
    places = set(places_of(proxies))

    def checked(connect):
        def wrapped(self, address):
            if self.family in (socket.AF_INET, socket.AF_INET6) and (
                    tuple(address[:2]) not in places and not is_public(address[0])):
                refuse()
            return connect(self, address)
        return wrapped
    socket.socket.connect = checked(socket.socket.connect)
    socket.socket.connect_ex = checked(socket.socket.connect_ex)


def only_public(ydl):
    watch_sockets(ydl)

    put = http.client.HTTPConnection.putrequest
    tunnel = http.client.HTTPConnection.set_tunnel

    def putrequest(self, method, url, *args, **kwargs):
        # Only a proxy gets a whole address here.
        if '://' in url and not is_public_name(urllib.parse.urlsplit(url).hostname):
            refuse()
        return put(self, method, url, *args, **kwargs)

    def set_tunnel(self, host, *args, **kwargs):
        if not is_public_name(host):
            refuse()
        return tunnel(self, host, *args, **kwargs)
    http.client.HTTPConnection.putrequest = putrequest
    http.client.HTTPConnection.set_tunnel = set_tunnel

    from yt_dlp.socks import sockssocket
    make = sockssocket._make_proxy

    def _make_proxy(self, connect, address):
        if self._proxy and not is_public_name(address[0]):
            refuse()
        return make(self, connect, address)
    sockssocket._make_proxy = _make_proxy

    build = ydl.build_request_director

    def build_request_director(handlers, preferences=None):
        return build([one for one in handlers if one.RH_KEY in CHECKED], preferences)
    ydl.build_request_director = build_request_director
    # With --verbose, yt-dlp has made one already, and that one still has all of them.
    made = ydl.__dict__.pop('_request_director', None)
    if made:
        made.close()

    ask = ydl.urlopen

    def urlopen(request):
        try:
            return ask(request)
        except Exception as error:
            if REFUSED in str(error):
                # Not an error of the network, after which yt-dlp would try again.
                raise ExtractorError(REFUSED, expected=True) from error
            raise
    ydl.urlopen = urlopen

    from yt_dlp.downloader.external import ExternalFD, FFmpegFD
    ExternalFD.real_download = FFmpegFD.real_download = refuse
    from yt_dlp.extractor.openload import PhantomJSwrapper
    PhantomJSwrapper.__init__ = refuse


class GrabmuxOnlyPublicPP(PostProcessor):
    def __init__(self, downloader=None):
        super().__init__(downloader)
        # Whatever goes wrong here ends yt-dlp before its first request.
        only_public(downloader)
`.trimStart()
