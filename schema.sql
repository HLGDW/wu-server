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

-- 2.5. Private inbox. Contact / message aliases share a single receipt.
-- Legacy imports can preserve id and at, leaving receipt NULL.
CREATE TABLE IF NOT EXISTS contacts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  category TEXT NOT NULL,
  message TEXT NOT NULL,
  at TEXT NOT NULL,
  receipt TEXT UNIQUE
);
-- Keep rate-limit identifiers out of the permanent message record.
CREATE TABLE IF NOT EXISTS contact_rate (
  fingerprint TEXT PRIMARY KEY NOT NULL,
  ip_hash TEXT NOT NULL,
  posted_at INTEGER NOT NULL,
  contact_id INTEGER NOT NULL REFERENCES contacts(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS contact_rate_by_ip ON contact_rate (ip_hash, posted_at);
CREATE INDEX IF NOT EXISTS contact_rate_expiry ON contact_rate (posted_at);

-- Choice 3 opens a suggestion form, so only choices 0..2 can accumulate votes.
-- Counts survive expiry of anonymous network receipts, which contain no choice.
CREATE TABLE IF NOT EXISTS poll_counts (
  issue TEXT NOT NULL,
  choice INTEGER NOT NULL CHECK (choice IN (0, 1, 2)),
  votes INTEGER NOT NULL CHECK (typeof(votes) = 'integer' AND votes >= 0),
  PRIMARY KEY (issue, choice)
);
CREATE TABLE IF NOT EXISTS poll_rate (
  issue TEXT NOT NULL,
  ip_hash TEXT NOT NULL,
  nonce TEXT NOT NULL,
  posted_at INTEGER NOT NULL,
  PRIMARY KEY (issue, ip_hash)
);
CREATE INDEX IF NOT EXISTS poll_rate_expiry ON poll_rate (posted_at);
