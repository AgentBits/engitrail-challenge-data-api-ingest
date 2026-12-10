# EngiTrail data challenge: Ingest a paginated API

A practice challenge from the [EngiTrail](https://engitrail.com) data track. Level: **Intermediate**.
Interview type: **coding**.

## The problem

A logistics company copies every shipment record from a partner's API into its warehouse each
night. The current script asks for one page after another and gives up at the first error. The
partner's API rate-limits busy clients with `429 Too Many Requests` and has the odd `503` during
deploys, so most nights the copy stops halfway and someone restarts it from the beginning. When
the partner's pages shift under load, the same shipment arrives twice and the finance dashboard
counts it twice.

Build an ingest job that pulls **every record exactly once**, survives rate limits and blips, and
picks up where it left off after a crash.

| File             | What's in it                                                                               |
| ---------------- | ------------------------------------------------------------------------------------------ |
| `src/types.ts`   | Already built: `ApiRecord`, `Page`, `CheckpointStore`, `RecordSink`, `Sleep`, `HttpError`. |
| `src/memory.ts`  | Already built: `MemoryCheckpoint` and `MemorySink`, for tests.                             |
| `src/backoff.ts` | Build `isRetryable` and `retryDelay`.                                                      |
| `src/http.ts`    | Build `getWithRetry`: one GET with retries.                                                |
| `src/ingest.ts`  | Build `ingest`: the pagination loop, de-duplication and checkpoints.                       |

The tests run the API locally with `test/support/fake-records-api.ts`, which can script failures
(`429`, `5xx`, dropped connections, a page sent twice). Read it to see exactly what it serves.

### The API

`GET {baseUrl}/records?limit=N` gives the first page; `GET {baseUrl}/records?limit=N&cursor=C`
gives the page after cursor `C` (URL-encode it). A page is
`{ "data": [ { "id": "...", ... } ], "next_cursor": "..." }`, and `next_cursor` is `null` on the
last page. Cursors are opaque: never build or change one, only send back what the API gave you.
`limit` must be from 1 to 100; an unknown cursor is a `400`.

### Retries (`src/backoff.ts`, `src/http.ts`)

| Rule        | What it means                                                                                                                                                                                                    |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Retry       | `429`, every `5xx` (500 to 599), and a request where `fetch` itself throws (a dropped connection).                                                                                                               |
| Never retry | Every other status. A `400`, `401`, `404`... throws `new HttpError(status)` at once.                                                                                                                             |
| How many    | At most `maxRetries` retries for each request (default 5), so at most `maxRetries + 1` tries. The count starts again for each page.                                                                              |
| Backoff     | Before retry number `k` (1 for the first retry), wait `baseDelayMs × 2^(k − 1)`: 500, 1000, 2000... ms by default. No jitter.                                                                                    |
| Retry-After | If the failed answer has a `Retry-After` header of whole seconds (only digits, such as `3` or `0`), wait that many seconds instead. Any other value (a date, `1.5`, `soon`) is ignored, and the backoff applies. |
| Cap         | No wait is longer than `maxDelayMs` (default 30000), whichever rule gave it.                                                                                                                                     |
| Giving up   | Out of retries: throw `new HttpError(status)` for the last status, or the network error itself.                                                                                                                  |
| Waiting     | Always wait with the injected `sleep`, once before each retry, and never otherwise. Tests pass a fake `sleep`, so nothing really waits.                                                                          |

`isRetryable(status)` and `retryDelay(retry, retryAfter, { baseDelayMs, maxDelayMs })` are tested
on their own.

### The job (`src/ingest.ts`)

`ingest({ baseUrl, sink, checkpoint, pageSize?, sleep?, maxRetries?, baseDelayMs?, maxDelayMs? })`:

1. Start from `await checkpoint.load()` (`null` is the first page).
2. Request a page (`limit` is `pageSize`, default 100), with retries.
3. Drop every record whose `id` has already been written in this run, including repeats inside the
   page. The first copy wins.
4. Write the new records with **one** `sink.write` call (no call when there are none).
5. Only then `checkpoint.save(page.next_cursor)`, so a crash never skips a page.
6. Stop after saving a `null` cursor; otherwise go on from step 2 with `next_cursor`.

If the sink or the API throws, `ingest` throws too, and the checkpoint keeps the last page that was
fully written: the next run resumes from there. It returns
`{ pages, written, skipped, retries }`: pages received (a page sent twice counts twice), records
written in this run, records skipped as duplicates, and retries over all requests.

## Constraints

- Change only `src/backoff.ts`, `src/http.ts` and `src/ingest.ts`, and keep the names and types of
  their exports. Don't change `src/types.ts`, `src/memory.ts` or `test/support/`.
- Use Node's built-in `fetch`; no HTTP or retry package or other dependency.
- No real waiting: every wait goes through the injected `sleep`.
- Use exactly the retry, backoff and Retry-After rules above.

## Done means

- Every record arrives once, in order, for any number of records and page size.
- 429, 5xx and dropped connections are retried with exponential backoff and Retry-After, capped at
  `maxDelayMs`, at most `maxRetries` times for each request; other 4xx are never retried.
- The checkpoint is saved after each page is written, and a crashed run resumes from it with nothing
  lost or doubled.
- A page served twice (or overlapping the one before) writes no record twice.
- The starter tests and the template's own tests pass, and `npm run typecheck` is clean.

## Getting started

New to this? You need [Node.js](https://nodejs.org) 22.18 or newer. Then:

```sh
npm ci
npm test            # the starter tests fail until you build the three modules
npm run typecheck
```

1. On GitHub, click **Use this template** to make your own copy of this repository.
2. In EngiTrail, open the challenge and connect your copy.
3. Plan your approach on the challenge's Plan board, then build it on the branch EngiTrail
   creates and open a pull request.

When you submit, EngiTrail runs these tests plus extra checks of the same rules on the commit you
submit. Their code isn't shown, so build to the rules above rather than to the tests.
