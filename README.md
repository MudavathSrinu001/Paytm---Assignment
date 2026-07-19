# URL Shortener & Link Analytics

A small service that turns long URLs into short codes and redirects
visitors back to the original link, with basic click analytics.

Zero runtime dependencies — it's built on Node's built-in `http`
module and a JSON-file datastore, so `npm install` is a no-op and
there's nothing to compile.

## Requirements

- Node.js 20+ (uses the built-in `node:test` runner and global `fetch`)

## Install

```bash
npm install   # no-op — no dependencies — but included for a normal workflow
```

## Run

```bash
npm start
# or: node src/server.js
```

The server listens on `http://localhost:3000` by default. Config is
via environment variables:

| Variable    | Default                        | Purpose                                   |
|-------------|---------------------------------|--------------------------------------------|
| `PORT`      | `3000`                         | port to listen on                          |
| `DATA_FILE` | `./data/links.json`            | where mappings are persisted               |
| `BASE_URL`  | `http://localhost:<PORT>`      | prefix used when building `shortUrl` in responses |

Data is persisted to `data/links.json` between restarts (path
configurable — see above).

## Test

```bash
npm test
# or: node --test
```

33 tests across unit tests (short-code generation, validators, the
core link service) and HTTP integration tests (full request/response
cycle against a real server on an ephemeral port).

## API

### `POST /shorten`

```bash
curl -X POST http://localhost:3000/shorten \
  -H 'Content-Type: application/json' \
  -d '{"url": "https://example.com/some/very/long/path"}'
```

```json
{ "code": "1", "shortUrl": "http://localhost:3000/1", "longUrl": "https://example.com/some/very/long/path" }
```

- `201` — a new code was created.
- `200` — the same URL had already been shortened; the existing code
  is returned instead of minting a new one (see write-up for why).
- `400` — the URL is missing, malformed, or not http(s).

Optionally supply a custom alias:

```bash
curl -X POST http://localhost:3000/shorten \
  -H 'Content-Type: application/json' \
  -d '{"url": "https://example.com/page", "customAlias": "my-link"}'
```

- `409` — the requested alias is already taken.
- `400` — the alias fails validation (3–32 chars, letters/digits/`-`/`_`, not a reserved word like `api` or `health`).

### `GET /:code`

Redirects (`301`) to the original URL, or returns `404` with a JSON
body if the code is unknown.

### `GET /api/stats/:code`

Bonus endpoint (the assignment title mentions "Link Analytics"):
returns `{ code, longUrl, createdAt, clicks }`, or `404` if unknown.

### `GET /health`

Liveness check, returns `{ "status": "ok" }`.

## Design decisions

See `WRITEUP.md` for the full reasoning, trade-offs, and how AI was
used while building this. Short version:

- **Short codes**: base62 encoding of a persisted, monotonically
  increasing counter. Collision-free by construction — every integer
  the counter hands out is unique, and the encoding is bijective — not
  by probabilistic luck. A defensive check against custom aliases
  guards the one remaining edge case (see `linkService.js`).
- **Duplicate URLs**: re-shortening the same URL without a custom
  alias is idempotent — it returns the existing code rather than
  creating a duplicate row. Supplying a custom alias always creates a
  new, distinct mapping.
- **Datastore**: a small JSON-file-backed store behind a narrow
  interface (`getLink`/`setLink`/...), so it's a one-class swap for a
  real database later. Chosen for zero setup friction in a
  time-boxed exercise, not because it's what I'd run in production.

## Project structure

```
src/
  shortCode.js    base62 encode/decode
  validators.js   URL + alias validation and normalization
  store.js        JSON-file persistence layer
  linkService.js  core business logic (shorten / resolve / stats)
  app.js          HTTP layer (routing, request/response handling)
  server.js       entrypoint / config wiring
tests/
  shortCode.test.js
  validators.test.js
  linkService.test.js
  app.test.js     end-to-end HTTP tests
```
