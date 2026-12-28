import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { AGE_LIMIT } from './age-limit'
import { CLIPS } from './clips'
import { CUT_PARTS } from './cut-parts'
import { FILE_FORMATS } from '@shared/backend/engines/file-formats'
import { KEEP_PIECES } from './keep-pieces'
import { MUSIC_LISTS } from './music-lists'
import { NAME_LISTS } from './name-lists'
import { ONLY_PUBLIC } from './only-public'
import { PLAIN_PROXY } from './plain-proxy'
import { POST_SITES } from './post-sites'
import { READ_STORIES } from './read-stories'
import { RECORD_LIVE } from './record-live'
import { SAY_PUBLIC } from './say-public'
import { SHORT_LINKS } from './short-links'

/** What makes yt-dlp keep YouTube's player between two videos, and where Grabmux's own additions are. */
export interface KeptPlayers {
  /** Grabmux's own cache of yt-dlp, one for each version of it. */
  cache: string
  /** Has nothing but Grabmux's own files, and is the only place where yt-dlp may look for plugins. */
  plugins: string
}

/** yt-dlp writes this to its log when it uses something that was kept. */
export const KEPT_MESSAGE = '[debug] Grabmux kept this: '

/**
 * YouTube's player is a script of several megabytes. yt-dlp fetches it for every video and prepares
 * it again, although it changes only when YouTube publishes a new version. yt-dlp can keep the
 * prepared form, but has that switched off, because it never tidies those files, and still fetches
 * the script to look up one number in it.
 *
 * This file switches it on, keeps the number too, checks what was kept, and tidies. It keeps nothing
 * else: some other sites would put a token of a sign-in there. If a new yt-dlp works in another way,
 * it reads as usual.
 */
export const KEEP_PLAYER = `
import contextlib
import hashlib
import json
import os

# What may be kept, and how many files of it. A player has a few megabytes, the others a few bytes.
LIMITS = {'challenge-solver': 6, 'youtube-sts': 50, 'youtube-sigfuncs': 50}


def checksum(key, data):
    return hashlib.sha256(json.dumps([key, data]).encode()).hexdigest()


def own_cache():
    from yt_dlp.cache import Cache

    def place(cache, section, key):
        folder = os.path.join(cache._get_root_dir(), section)
        return folder, os.path.join(folder, hashlib.sha256(key.encode()).hexdigest()[:32] + '.json')

    def store(self, section, key, data, dtype='json'):
        if section not in LIMITS or not self.enabled:
            return
        with contextlib.suppress(Exception):
            from yt_dlp.utils import write_json_file
            folder, file = place(self, section, key)
            os.makedirs(folder, exist_ok=True)
            write_json_file({'sum': checksum(key, data), 'data': data}, file)
            files = sorted(os.scandir(folder), key=lambda one: one.stat().st_mtime, reverse=True)
            for old in files[LIMITS[section]:]:
                os.unlink(old.path)

    def load(self, section, key, dtype='json', default=None, *, min_ver=None):
        if section not in LIMITS or not self.enabled:
            return default
        try:
            file = place(self, section, key)[1]
            with open(file, encoding='utf-8') as opened:
                kept = json.load(opened)
            if kept['sum'] != checksum(key, kept['data']):
                return default
        except Exception:
            return default
        with contextlib.suppress(Exception):
            # The ones that were not used for the longest time are removed first.
            os.utime(file)
        self._ydl.write_debug(f'Grabmux kept this: {section}')
        return kept['data']

    Cache.store, Cache.load = store, load


def keep_players():
    from yt_dlp.extractor.youtube import YoutubeIE
    from yt_dlp.extractor.youtube.jsc._builtin.ejs import EJSBaseJCP

    if EJSBaseJCP._ENABLE_PREPROCESSED_PLAYER_CACHE is False:
        EJSBaseJCP._ENABLE_PREPROCESSED_PLAYER_CACHE = True

    look_up = YoutubeIE._load_player_data_from_cache
    put = YoutubeIE._store_player_data_to_cache

    # 'sts' is the number that YouTube wants to hear, and it belongs to one version of the player.
    def _load_player_data_from_cache(self, name, *keys, use_disk_cache=False):
        return look_up(self, name, *keys, use_disk_cache=use_disk_cache or name == 'sts')

    def _store_player_data_to_cache(self, data, name, *keys, use_disk_cache=False):
        return put(self, data, name, *keys, use_disk_cache=use_disk_cache or name == 'sts')

    YoutubeIE._load_player_data_from_cache = _load_player_data_from_cache
    YoutubeIE._store_player_data_to_cache = _store_player_data_to_cache


own_cache()
with contextlib.suppress(Exception):
    keep_players()
`.trimStart()

/** Puts the files where yt-dlp looks for them. Without them, every video is read as if it were the first. */
export async function keepPlayers(folders: KeptPlayers): Promise<KeptPlayers | undefined> {
  const put = async (name: string, text: string, kind = 'extractor') => {
    const file = join(folders.plugins, 'grabmux', 'yt_dlp_plugins', kind, name)
    if ((await readFile(file, 'utf8').catch(() => '')) === text) return
    await mkdir(dirname(file), { recursive: true })
    await writeFile(file, text)
  }
  try {
    await put('keep_player.py', KEEP_PLAYER)
    // yt-dlp loads them in the order of their names, and the next one looks at what this one reads.
    await put('read_stories.py', READ_STORIES)
    await put('say_public.py', SAY_PUBLIC)
    await put('name_lists.py', NAME_LISTS)
    await put('post_sites.py', POST_SITES)
    await put('short_links.py', SHORT_LINKS)
    await put('music_lists.py', MUSIC_LISTS)
    await put('cut_parts.py', CUT_PARTS)
    await put('file_formats.py', FILE_FORMATS)
    await put('keep_pieces.py', KEEP_PIECES)
    await put('clips.py', CLIPS)
    await put('age_limit.py', AGE_LIMIT)
    // It comes before the recorder, which does not need FFmpeg.
    await put('plain_proxy.py', PLAIN_PROXY)
    await put('record_live.py', RECORD_LIVE)
    await put('only_public.py', ONLY_PUBLIC, 'postprocessor')
    return folders
  } catch {
    return undefined
  }
}
