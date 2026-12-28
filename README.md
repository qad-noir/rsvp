# RSVP on Cloudflare Pages

Use Node 22.19+ (22.x) or Node 24 and run npm ci. The local Node server remains available with npm run dev.

## Local Pages test

1. Run npm run db:pages -- --local.
2. Run npx wrangler d1 execute rsvp-weddings --local --file migrations/0002_links.sql --yes.
3. Run npm run dev:pages. Open http://localhost:3061/.
4. Run node scripts/check-pages.mjs in another terminal. This writes a test wedding and two responses to the local emulator only.

## Production

This project uses direct upload. Log in with npx wrangler login, verify the account email and activate R2. The database ID in wrangler.jsonc identifies the existing rsvp-weddings database. For a different account create your own D1 database and replace that ID.

- npx wrangler pages project create rsvp --production-branch master
- npx wrangler r2 bucket create rsvp-photos
- npm run db:pages -- --remote
- npx wrangler d1 execute rsvp-weddings --remote --file migrations/0002_links.sql --yes
- npm run deploy:pages

Run creation commands only for missing resources. The editable template uses fictional details from template.mjs and generated portraits in template/. It requires no database import. Keep real invitation photos, SQLite files, host links and credentials out of Git.

Re-run npm run deploy:pages after changes. Pushing to GitHub alone does not deploy a direct-upload project. Do not publish the project root. The public build goes in dist/ and Wrangler bundles functions/ separately.
Production: https://rsvp-eye.pages.dev/ · Private links keep the /w/ route with the host token after the hash.
