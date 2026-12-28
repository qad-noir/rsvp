CREATE TABLE IF NOT EXISTS invitation_links (
  slug TEXT PRIMARY KEY,
  wedding TEXT UNIQUE NOT NULL REFERENCES weddings(id)
);
INSERT OR IGNORE INTO invitation_links (slug,wedding)
SELECT 'sample-wedding',id FROM weddings WHERE id='c7b37228-799d-4b6c-8890-a8810ec512e8';
