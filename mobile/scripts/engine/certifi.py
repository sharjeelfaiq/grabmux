"""Takes the place of the package certifi, which curl_cffi and yt-dlp ask for a list of authorities.

The original brings its own list. Grabmux trusts the authorities of the phone and nobody else, so
this one names the file that the app has made from them.
"""

import os

__version__ = "phone"


def where() -> str:
    return os.environ["SSL_CERT_FILE"]


def contents() -> str:
    with open(where(), encoding="ascii") as file:
        return file.read()
