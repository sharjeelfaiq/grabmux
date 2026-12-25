"""Writes the C source that connects curl_cffi with its curl library, as its own scripts/build.py
does. That one also downloads the library, which has to come from engines.json here.

    python3.14 wrapper-source.py <folder of curl_cffi> <target file>
"""

import sys
from pathlib import Path

from cffi import FFI

sources, target = Path(sys.argv[1]), sys.argv[2]
builder = FFI()
builder.set_source("curl_cffi._wrapper", '#include "shim.h"')
builder.cdef((sources / "ffi/cdef.c").read_text())
builder.emit_c_code(target)
