/**
 * Starts yt-dlp in less time, and changes nothing about what it finds.
 *
 * yt-dlp is one zip file, and Python would translate its code again at every start. So the script
 * unpacks it once, and Python keeps the translation beside the files. If anything goes wrong with
 * that, for example on a full phone, yt-dlp starts from its own file as usual.
 *
 * With a cache, yt-dlp also keeps the prepared form of YouTube's player, which is the slowest part
 * of reading a video on a phone. yt-dlp has this switched off, because it never tidies those files.
 * The script does. It is used only while a video is read.
 *
 *     python start.py <yt-dlp> <folder for its files> <options of yt-dlp>
 */
export const START_SCRIPT = `
import os
import shutil
import sys
import tempfile
import zipfile

file, folder = sys.argv[1:3]
sys.argv = [file, *sys.argv[3:]]
sys.dont_write_bytecode = False


def unpack():
    if os.path.isfile(os.path.join(folder, '__main__.py')):
        return
    os.makedirs(os.path.dirname(folder), exist_ok=True)
    partial = tempfile.mkdtemp(prefix='unpacking-', dir=os.path.dirname(folder))
    try:
        with zipfile.ZipFile(file) as archive:
            archive.extractall(partial)
        os.rename(partial, folder)
    finally:
        # Also when another start was quicker.
        shutil.rmtree(partial, ignore_errors=True)


def load(place):
    sys.path[0] = place
    import yt_dlp
    return yt_dlp


def keep_players():
    if '--cache-dir' not in sys.argv:
        return
    from yt_dlp.extractor.youtube.jsc._builtin.ejs import EJSBaseJCP
    if EJSBaseJCP._ENABLE_PREPROCESSED_PLAYER_CACHE is not False:
        return
    EJSBaseJCP._ENABLE_PREPROCESSED_PLAYER_CACHE = True
    players = os.path.join(sys.argv[sys.argv.index('--cache-dir') + 1], EJSBaseJCP._CACHE_SECTION)
    if os.path.isdir(players):
        files = sorted((entry for entry in os.scandir(players)), key=lambda one: one.stat().st_mtime)
        for old in files[:-4]:
            os.unlink(old.path)


try:
    unpack()
except Exception:
    pass
try:
    yt_dlp = load(folder)
except Exception:
    shutil.rmtree(folder, ignore_errors=True)
    for name in [name for name in sys.modules if name.split('.')[0] == 'yt_dlp']:
        del sys.modules[name]
    yt_dlp = load(file)
try:
    keep_players()
except Exception:
    # Another version of yt-dlp may do this in its own way.
    pass
yt_dlp.main()
`.trimStart()
