CREATE TABLE IF NOT EXISTS weddings (
  id TEXT PRIMARY KEY,
  token TEXT NOT NULL,
  details TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS guests (
  wedding TEXT NOT NULL REFERENCES weddings(id),
  name TEXT NOT NULL,
  attending TEXT NOT NULL,
  size INTEGER NOT NULL,
  note TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS guest_list ON guests(wedding);
