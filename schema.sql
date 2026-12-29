-- HLGDW_DB. Reapplying this schema leaves posts, moderation and likes intact.
-- Import legacy items in array order. Keep id as text even for numeric IDs.
CREATE TABLE IF NOT EXISTS discussions (
  seq INTEGER PRIMARY KEY,
  id TEXT NOT NULL UNIQUE,
  topic TEXT NOT NULL,
  nick TEXT NOT NULL DEFAULT '匿名读者',
  badge TEXT NOT NULL DEFAULT '读者',
  text TEXT NOT NULL,
  date TEXT NOT NULL,
  likes INTEGER NOT NULL DEFAULT 0 CHECK (likes >= 0),
  hidden INTEGER NOT NULL DEFAULT 0 CHECK (hidden IN (0, 1))
);
CREATE INDEX IF NOT EXISTS discussions_visible ON discussions (hidden, seq);

-- Keys are seed:<topic>:<index>. Only the extra likes belong in D1.
CREATE TABLE IF NOT EXISTS discussion_seed_likes (
  id TEXT PRIMARY KEY NOT NULL,
  likes INTEGER NOT NULL DEFAULT 0 CHECK (likes >= 0)
);

-- Short-lived posting limit, never returned to readers or stored on posts.
CREATE TABLE IF NOT EXISTS discussion_rate (
  ip_hash TEXT NOT NULL,
  posted_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS discussion_rate_by_ip ON discussion_rate (ip_hash, posted_at);
CREATE INDEX IF NOT EXISTS discussion_rate_expiry ON discussion_rate (posted_at);
