CREATE TABLE IF NOT EXISTS runs (
  id TEXT PRIMARY KEY,
  sid TEXT NOT NULL,           -- SHA-256 of the visitor's cookie, never the cookie itself
  idem TEXT NOT NULL,          -- one submission creates one run
  status TEXT NOT NULL,
  data TEXT NOT NULL,          -- what the page shows
  pool TEXT NOT NULL DEFAULT '{}', -- short passages kept for redrafting, never sent to the page
  ver INTEGER NOT NULL DEFAULT 1,
  lock TEXT,
  lock_at INTEGER NOT NULL DEFAULT 0,
  created INTEGER NOT NULL,
  expires INTEGER NOT NULL,
  UNIQUE (sid, idem)
);
CREATE INDEX IF NOT EXISTS runs_sid ON runs (sid, created);
CREATE INDEX IF NOT EXISTS runs_expires ON runs (expires);
CREATE TABLE IF NOT EXISTS usage (
  scope TEXT PRIMARY KEY,
  n INTEGER NOT NULL,
  expires INTEGER NOT NULL
);
