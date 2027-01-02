export interface Migration {
  version: number
  sql: string
}

/** Add new entries at the end. Never change one that has been released. */
export const migrations: readonly Migration[] = [
  {
    version: 1,
    sql: `
      CREATE TABLE settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      ) STRICT;

      CREATE TABLE downloads (
        id INTEGER PRIMARY KEY,
        video_id TEXT NOT NULL,
        title TEXT NOT NULL,
        quality TEXT NOT NULL,
        file_path TEXT NOT NULL,
        finished_at TEXT NOT NULL
      ) STRICT;

      CREATE TABLE queue_items (
        id INTEGER PRIMARY KEY,
        position INTEGER NOT NULL,
        video_id TEXT NOT NULL,
        title TEXT NOT NULL,
        quality TEXT NOT NULL,
        state TEXT NOT NULL DEFAULT 'waiting'
          CHECK (state IN ('waiting', 'running', 'failed', 'done')),
        added_at TEXT NOT NULL
      ) STRICT;
    `,
  },
  {
    version: 2,
    sql: 'ALTER TABLE queue_items ADD COLUMN failure TEXT;',
  },
  {
    version: 3,
    sql: `
      CREATE TABLE unfinished_downloads (
        id INTEGER PRIMARY KEY,
        video_id TEXT NOT NULL,
        title TEXT NOT NULL,
        quality TEXT NOT NULL,
        folder TEXT NOT NULL,
        started_at TEXT NOT NULL,
        UNIQUE (video_id, quality)
      ) STRICT;
    `,
  },
  {
    version: 4,
    sql: `
      ALTER TABLE queue_items ADD COLUMN subtitles TEXT;
      ALTER TABLE unfinished_downloads ADD COLUMN subtitles TEXT;
    `,
  },
  {
    // Until now these two qualities were always saved as MKV.
    version: 5,
    sql: `
      UPDATE downloads SET quality = json_set(quality, '$.container', 'mkv')
        WHERE json_extract(quality, '$.kind') IN ('best', 'resolution');
      UPDATE queue_items SET quality = json_set(quality, '$.container', 'mkv')
        WHERE json_extract(quality, '$.kind') IN ('best', 'resolution');
      UPDATE unfinished_downloads SET quality = json_set(quality, '$.container', 'mkv')
        WHERE json_extract(quality, '$.kind') IN ('best', 'resolution');
    `,
  },
  {
    version: 6,
    sql: `
      CREATE TABLE pictures (
        video_id TEXT PRIMARY KEY,
        jpeg BLOB NOT NULL
      ) STRICT;
    `,
  },
  {
    version: 7,
    sql: `
      CREATE TABLE failed_downloads (
        id INTEGER PRIMARY KEY,
        video_id TEXT NOT NULL UNIQUE,
        title TEXT NOT NULL,
        quality TEXT NOT NULL,
        subtitles TEXT,
        failure TEXT NOT NULL,
        log TEXT,
        failed_at TEXT NOT NULL
      ) STRICT;
    `,
  },
  {
    version: 8,
    sql: 'ALTER TABLE downloads ADD COLUMN duration_seconds REAL;',
  },
  {
    version: 9,
    sql: `
      CREATE TABLE queue_groups (
        id INTEGER PRIMARY KEY,
        name TEXT NOT NULL,
        digits INTEGER NOT NULL,
        saved INTEGER NOT NULL DEFAULT 0
      ) STRICT;
      ALTER TABLE queue_items ADD COLUMN group_id INTEGER;
      ALTER TABLE queue_items ADD COLUMN place INTEGER;
    `,
  },
  {
    // Those that the user took out of the history, so that they can still be marked.
    version: 10,
    sql: `
      CREATE TABLE remembered_videos (
        video_id TEXT PRIMARY KEY,
        quality TEXT NOT NULL,
        file_path TEXT NOT NULL,
        finished_at TEXT NOT NULL
      ) STRICT;
    `,
  },
  {
    // Playlists and channels whose new videos the user wants to get later.
    version: 11,
    sql: `
      CREATE TABLE kept_lists (
        id INTEGER PRIMARY KEY,
        link TEXT NOT NULL UNIQUE,
        title TEXT NOT NULL,
        quality TEXT NOT NULL,
        folder TEXT NOT NULL,
        looked_at TEXT,
        is_gone INTEGER NOT NULL DEFAULT 0,
        known TEXT NOT NULL,
        taken TEXT NOT NULL DEFAULT '[]',
        found TEXT NOT NULL DEFAULT '[]'
      ) STRICT;
    `,
  },
  {
    // The names and places of the files, for a video that was split into its chapters.
    version: 12,
    sql: 'ALTER TABLE downloads ADD COLUMN files TEXT;',
  },
  {
    // From the copy of another device, so its file is not known to be one of Grabmux.
    version: 13,
    sql: 'ALTER TABLE downloads ADD COLUMN is_copied INTEGER NOT NULL DEFAULT 0;',
  },
  {
    // The songs of an album get their numbers.
    version: 14,
    sql: 'ALTER TABLE queue_groups ADD COLUMN is_album INTEGER NOT NULL DEFAULT 0;',
  },
  {
    // How the new videos of a list are saved by themselves. Empty when only the user looks for them.
    version: 15,
    // A group in the queue knows the list that it was saved for without the user.
    sql: `
      ALTER TABLE kept_lists ADD COLUMN follow TEXT;
      ALTER TABLE queue_groups ADD COLUMN followed_list INTEGER;
      CREATE TABLE followed_days (
        day TEXT PRIMARY KEY,
        videos INTEGER NOT NULL,
        bytes INTEGER NOT NULL
      ) STRICT;
    `,
  },
  {
    // The phones or PCs that may send videos to this device. The ID is the fingerprint of a certificate.
    version: 16,
    sql: `
      CREATE TABLE paired_devices (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        address TEXT,
        added_at INTEGER NOT NULL,
        used_at INTEGER NOT NULL
      ) STRICT;
    `,
  },
  {
    // Lists in which the user puts saved videos. AUTOINCREMENT, because a video that comes back to the
    // history must not find another collection under the number of one that is gone.
    version: 17,
    sql: `
      CREATE TABLE collections (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        place INTEGER NOT NULL
      ) STRICT;
      ALTER TABLE downloads ADD COLUMN collections TEXT NOT NULL DEFAULT '[]';
      ALTER TABLE kept_lists ADD COLUMN collection INTEGER;
      ALTER TABLE queue_groups ADD COLUMN collection INTEGER;
    `,
  },
  {
    // Where the user stopped listening to a long recording.
    version: 18,
    sql: 'ALTER TABLE downloads ADD COLUMN place TEXT',
  },
  {
    // The channel of a saved video, for the hint that it can be followed. Older ones have none.
    version: 19,
    sql: `
      ALTER TABLE downloads ADD COLUMN channel TEXT;
      ALTER TABLE downloads ADD COLUMN channel_link TEXT;
    `,
  },
  {
    // Which pieces of the video each file has, to find a sentence in it. Older ones do not say it.
    version: 20,
    sql: 'ALTER TABLE downloads ADD COLUMN cuts TEXT;',
  },
  {
    // The version of yt-dlp with which a video failed, so that only a newer one tries it again. Older rows have none.
    version: 21,
    sql: 'ALTER TABLE failed_downloads ADD COLUMN engine TEXT;',
  },
  {
    // When a backup brought the file of a video back, and when it was last known to be in one.
    version: 22,
    sql: `
      ALTER TABLE downloads ADD COLUMN restored_at INTEGER;
      ALTER TABLE downloads ADD COLUMN backed_up_at INTEGER;
    `,
  },
]
