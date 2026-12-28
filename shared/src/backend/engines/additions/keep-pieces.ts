/**
 * yt-dlp adds each piece to the file and writes down how many are there, to go on after a break. With
 * several pieces at once, it can write down pieces that arrived but were not added yet, and it would
 * leave them out later. This file writes down the piece that was added last, and how long the file was
 * then, so that work-folder.ts can drop what came after it. The record is replaced in one step, because
 * an empty one would lose everything. If a new yt-dlp works in another way, it keeps its own record.
 */
export const KEEP_PIECES = `
import contextlib
import json
import os
import re


def keep_pieces():
    from yt_dlp.downloader.fragment import FragmentFD

    def _write_ytdl_file(self, ctx):
        piece = re.search(r'-Frag(\\d+)$', ctx.get('fragment_filename_sanitized') or '')
        record = {
            'current_fragment': {'index': int(piece[1]) if piece else ctx['fragment_index']},
            'bytes': ctx['dest_stream'].tell() if piece else ctx.get('complete_frags_downloaded_bytes', 0),
        }
        record.update({key: ctx[key] for key in ('extra_state', 'fragment_count') if ctx.get(key) is not None})
        file = self.ytdl_filename(ctx['filename'])
        with open(file + '.new', 'w', encoding='utf-8') as opened:
            opened.write(json.dumps({'downloader': record}))
        # Another program can hold the old record for a moment. Then the next piece writes a newer one.
        with contextlib.suppress(PermissionError):
            os.replace(file + '.new', file)

    if callable(FragmentFD._write_ytdl_file):
        FragmentFD._write_ytdl_file = _write_ytdl_file


with contextlib.suppress(Exception):
    keep_pieces()
`.trimStart()
