# Write-up

> Note: sections 1 and 2 below are about *your* process — what you asked
> for, where you pushed back, what you changed. Fill those in yourself,
> honestly, after you've actually read through the code. You'll be
> extending this exact project live in the next round, so it's worth
> doing for real, not just for the write-up.

## 1. What did you ask the AI to do, and what did you write or decide yourself?

_(Your answer — e.g. what you asked for, what you specified up front,
what you left to the assistant's judgment, and what you checked or
changed after the fact.)_

## 2. Where did you override, correct, or throw away the AI's output — and why?

_(Your answer — walk through the code, try breaking something, and
note anything you'd actually do differently. A few starting points if
you want them, once you've formed your own opinion:_
- _Is a JSON-file store the right call, or would you swap it for
  something else even at this scale?_
- _Is idempotent duplicate-handling (see below) the behavior you'd
  actually want, or would you have picked something else?_
- _Is the `/api/stats/:code` endpoint worth keeping, or scope creep?)_

## 3. The two or three biggest trade-offs, and the alternatives considered

**Datastore: JSON file vs. a real database.**
A single JSON file gives persistence with zero setup — no service to
install, no schema migration, easy to read and debug by eye. The cost
is that every write rewrites the whole file and there's no real
concurrency control, so it would fall over well before any serious
traffic. A production version would use Postgres for the mapping
table (indexed on `code`) plus a Redis cache in front of it for hot
reads on the redirect path, which is the expensive, latency-sensitive
operation here.

**Collision-avoidance: sequential counter + base62 vs. random codes.**
A random-string generator (e.g. 7 random base62 characters) is the
more common approach and works fine with a uniqueness check-and-retry
loop, but it's probabilistic — you're relying on the birthday bound
staying favorable, and short codes with random content also
sometimes get flagged by spam filters as auto-generated garbage. A
monotonic counter encoded to base62 is collision-free by
construction (each integer is unique, the encoding is bijective), and
it also produces short, sequentially-increasing codes, which is
arguably a downside if you don't want codes to reveal how many links
exist or leak creation order. That tradeoff — collision-proof and
compact vs. non-guessable — is the real one here.

**Duplicate URLs: idempotent reuse vs. always minting a new code.**
Re-shortening the same URL returns the existing code instead of
creating a new one, unless a custom alias is supplied. This keeps the
store from filling up with N identical rows for one destination and
gives callers a stable code per URL. The alternative — always
generate a fresh code — is arguably more "RESTful" (POST creates a
new resource every time) and would matter if you wanted per-shorten
click attribution (e.g. tracking which specific share of a link got
clicked). I picked idempotency for simplicity within the scope of
this exercise; it's a genuinely close call and worth discussing.

## 4. What's missing, or what would you do with another day?

- Rate limiting on `/shorten` (currently unlimited).
- Swap the JSON-file store for Postgres + Redis, as above.
- URL-safety checks beyond scheme filtering — e.g. blocking known
  malicious-URL lists, or a preview step before redirecting.
- Alias/URL expiration (TTL) and a delete endpoint.
- A visible collision-count metric to actually observe the
  counter+base62 approach never colliding under load, rather than
  just asserting it in a test.
- Structured logging and basic request metrics.
