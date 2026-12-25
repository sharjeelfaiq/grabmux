"""Packs the standard library of Python for the app: compiled, and without what nobody uses here.

    python3.14 pack-python.py <lib/python3.14> <folder of packages> <python.zip>

Inside are lib/python314.zip, which Python reads as it is, and the parts written in C, which have to
be real files. The packages are real files too, because they look for their parts beside them.
Python 3.14 has to run this, because each version compiles in its own way.
"""

import compileall
import io
import shutil
import sys
import tempfile
import zipfile
from pathlib import Path

UNUSED = {
    "__phello__", "_pyrepl", "ensurepip", "idlelib", "lib-dynload", "pydoc_data", "site-packages",
    "test", "tkinter", "turtledemo", "unittest", "venv",
}
UNUSED_FILES = {"turtle.py", "pydoc.py", "doctest.py", "pdb.py"}
UNUSED_PARTS = ("_test", "_xx", "xx", "_ctypes_test")
FIXED_TIME = (2020, 1, 1, 0, 0, 0)

stdlib, packages, target = map(Path, sys.argv[1:])
if sys.version_info[:2] != (3, 14):
    sys.exit("Python 3.14 has to run this")


def add(archive: zipfile.ZipFile, name: str, data: bytes, method: int) -> None:
    """The same input always gives the same file."""
    info = zipfile.ZipInfo(name, FIXED_TIME)
    info.compress_type = method
    info.external_attr = 0o444 << 16
    archive.writestr(info, data)


def compiled(folder: Path) -> list[Path]:
    done = compileall.compile_dir(
        folder, quiet=1, legacy=True, optimize=0, stripdir=str(folder),
        invalidation_mode=__import__("py_compile").PycInvalidationMode.UNCHECKED_HASH,
    )
    if not done:
        sys.exit(f"A part of {folder} could not be compiled")
    return sorted(folder.rglob("*.pyc"))


with tempfile.TemporaryDirectory() as folder:
    copy = Path(folder) / "stdlib"
    shutil.copytree(
        stdlib,
        copy,
        ignore=lambda path, names: [
            name for name in names
            if name == "__pycache__" or (Path(path) == stdlib and name in UNUSED | UNUSED_FILES)
        ],
    )
    pure = io.BytesIO()
    with zipfile.ZipFile(pure, "w") as archive:
        for file in compiled(copy):
            name = file.relative_to(copy).as_posix()
            # Not compressed, because the zip file around it is.
            add(archive, name, file.read_bytes(), zipfile.ZIP_STORED)
    with zipfile.ZipFile(target, "w", compresslevel=9) as archive:
        add(archive, "lib/python314.zip", pure.getvalue(), zipfile.ZIP_DEFLATED)
        for file in sorted((stdlib / "lib-dynload").glob("*.so")):
            if not file.name.startswith(UNUSED_PARTS):
                name = f"lib/python3.14/lib-dynload/{file.name}"
                add(archive, name, file.read_bytes(), zipfile.ZIP_DEFLATED)
        own = Path(folder) / "packages"
        shutil.copytree(packages, own)
        compiled(own)
        for file in sorted(own.rglob("*")):
            if file.is_dir() or file.suffix == ".py":
                continue
            name = f"lib/python3.14/site-packages/{file.relative_to(own).as_posix()}"
            add(archive, name, file.read_bytes(), zipfile.ZIP_DEFLATED)
print(f"{target.name}: {target.stat().st_size} bytes")
