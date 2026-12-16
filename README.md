# Poto

**Just say it.**

Poto is a text-first social network built around thoughts and conversations rather than popularity metrics.

## Product principles

- Text-first posts with optional media.
- Replies and conversations are first-class.
- No likes, reposts, follower counts, trending charts, or popularity rankings.
- Chronological feeds with clear geographic scope.
- Country is chosen by the member; it is never inferred from IP.
- Initial-based avatars with automatically assigned colour backgrounds.
- No flags in the interface.
- No password recovery: Poto stores salted password hashes, never plaintext passwords.

## Current implementation

The React + TypeScript + Vite frontend is still a local preview with sample posts. The Cloudflare API foundation has now been added:

- Cloudflare Worker API in `worker/index.ts`.
- D1 schema and indexes in `migrations/0001_initial.sql`.
- D1-backed accounts, sessions, posts, replies and per-account daily quotas.
- PBKDF2-HMAC-SHA-256 password hashing with a unique random salt (600,000 iterations).
- Opaque, random session tokens; only their SHA-256 hashes are stored.
- No password-reset endpoint or administrator reset mechanism.
- Registration and login IP throttles, per-user search throttling, 30 posts/day, 100 replies/day, 10-second post cooldown and 3-second reply cooldown.
- Cursor-friendly chronological post retrieval and bounded page sizes.
- Daily scheduled deletion of accounts that have not posted or replied for 30 days, including dependent posts, replies and sessions.
- Optional R2 media cleanup for objects stored under `users/<user-id>/`.

**Not yet live:** the Worker has not been deployed, the D1 database and R2 bucket have not been created or bound, and the frontend has not yet been connected to these API endpoints. Email verification also needs an email delivery provider before it can be enabled. Do not treat the preview as a live social network yet.

## Cloudflare setup

1. Create a D1 database named `poto`.
2. Create an R2 bucket named `poto-media`.
3. Set `APP_ORIGIN` in `worker/wrangler.toml` to the exact frontend origin (scheme included, no trailing slash).\n4. Configure the Cloudflare Pages environment variable `VITE_API_URL` to the deployed API Worker origin. Use a custom API hostname under the same site as the frontend where possible so secure session cookies work reliably.
5. Replace `REPLACE_WITH_D1_DATABASE_ID` with the database ID returned by Cloudflare.
6. Apply the schema with `npx wrangler d1 migrations apply poto --remote`.
7. Deploy with `npx wrangler deploy`.
8. Configure the frontend to call the deployed Worker API and send credentials with requests.

The daily cleanup cron is configured for 00:17 UTC. The inactivity clock resets only when a member publishes a post or reply. Login, reading and profile edits do not reset it.

## API endpoints

- `POST /api/auth/register` — username, email, display name, country and password (minimum 12 characters).
- `POST /api/auth/login` — username or email plus password.
- `POST /api/auth/logout` — revoke the current session.
- `GET /api/me` — current authenticated account.\n- `PATCH /api/me` — update display name, username, country and bio (signed in).
- `GET /api/posts?limit=20&before=<ISO timestamp>` — public chronological feed page; no account required.
- `POST /api/posts` — publish a post.
- `GET /api/posts/:id/replies` — public list of replies.
- `POST /api/posts/:id/replies` — publish a reply.
- `GET /api/search?q=<query>` — rate-limited text search.
- `GET /api/health` — health check.

There is deliberately no password-reset endpoint. A forgotten password is unrecoverable. Users must be warned clearly before registration.

## Run the frontend locally

```bash
npm install
npm run dev
```

## Check the project

```bash
npm run typecheck
npm run build
```

## Stack

- React, TypeScript and Vite
- Cloudflare Workers
- Cloudflare D1
- Cloudflare R2
