CREATE TABLE IF NOT EXISTS invitation_links (
  slug TEXT PRIMARY KEY,
  wedding TEXT UNIQUE NOT NULL REFERENCES weddings(id)
);
