// A local stand-in for a paginated records API, for the api-ingest challenge. Tests start it on a
// free port, give it the records it holds, and script failures for the next requests. No network
// beyond localhost.
//
//   GET /records?limit=N[&cursor=C]
//   200 { "data": [ { "id": "...", ... } ], "next_cursor": "..." | null }
//
// `limit` must be a whole number from 1 to 100 and `cursor` one this server handed out; otherwise
// the answer is 400 { "error": "..." }. Any other path is 404.
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";

export interface FakeRecord {
  id: string;
  [key: string]: unknown;
}

/** What the server does for one request, instead of serving the page normally. */
export type Fault =
  /** Serve the page normally (to script a failure for a later request). */
  | { serve: true }
  /** Answer with this status (and an error body), plus any headers such as Retry-After. */
  | { status: number; headers?: Record<string, string> }
  /** Drop the connection without answering. */
  | { drop: true }
  /** Serve the page normally, but starting this many records earlier (they're served twice). */
  | { overlap: number }
  /** Send the last successful answer again, word for word. */
  | { replay: true };

/** One request the server received. */
export interface RecordedRequest {
  path: string;
  cursor: string | null;
  limit: string | null;
  /** What the server did: the status it sent, or "drop". */
  outcome: number | "drop";
}

export interface FakeRecordsApi {
  /** Base URL, for example `http://127.0.0.1:53121`. */
  url: string;
  /** Every request received, oldest first. */
  requests: RecordedRequest[];
  /** Queue faults: each request takes the next one; with the queue empty, pages are served normally. */
  fail(...faults: Fault[]): void;
  close(): Promise<void>;
}

/** Made-up records r-0001, r-0002, ... with a little data each. */
export function makeRecords(count: number, start = 1): FakeRecord[] {
  return Array.from({ length: count }, (_, i) => {
    const n = start + i;
    return { id: `r-${String(n).padStart(4, "0")}`, amount_cents: (n * 731) % 10000, n };
  });
}

// Cursors are opaque to clients: the offset, base64url-encoded with a prefix.
const encode = (offset: number) => Buffer.from(`offset:${offset}`).toString("base64url");
function decode(cursor: string): number | null {
  const m = /^offset:(\d+)$/.exec(Buffer.from(cursor, "base64url").toString("utf8"));
  return m ? Number(m[1]) : null;
}

export async function startFakeRecordsApi(records: FakeRecord[]): Promise<FakeRecordsApi> {
  const requests: RecordedRequest[] = [];
  const queue: Fault[] = [];
  let last: string | null = null;

  const server = createServer((req, res) => {
    const url = new URL(req.url ?? "/", "http://localhost");
    const entry: RecordedRequest = {
      path: req.url ?? "",
      cursor: url.searchParams.get("cursor"),
      limit: url.searchParams.get("limit"),
      outcome: 200,
    };
    requests.push(entry);
    const send = (status: number, body: string, headers: Record<string, string> = {}) => {
      entry.outcome = status;
      res.writeHead(status, { "content-type": "application/json", ...headers });
      res.end(body);
    };

    if (url.pathname !== "/records" || req.method !== "GET")
      return send(404, JSON.stringify({ error: "not found" }));
    const fault = queue.shift();
    if (fault && "drop" in fault) {
      entry.outcome = "drop";
      req.socket.destroy();
      return;
    }
    if (fault && "status" in fault)
      return send(
        fault.status,
        JSON.stringify({ error: `scripted ${fault.status}` }),
        fault.headers,
      );
    if (fault && "replay" in fault && last !== null) return send(200, last);

    const limitText = entry.limit ?? "";
    const limit = /^\d+$/.test(limitText) ? Number(limitText) : NaN;
    if (!(limit >= 1 && limit <= 100))
      return send(400, JSON.stringify({ error: "limit must be a whole number from 1 to 100" }));
    let offset = 0;
    if (entry.cursor !== null) {
      const decoded = decode(entry.cursor);
      if (decoded === null || decoded > records.length)
        return send(400, JSON.stringify({ error: "unknown cursor" }));
      offset = decoded;
    }
    if (fault && "overlap" in fault) offset = Math.max(0, offset - fault.overlap);
    const end = Math.min(records.length, offset + limit);
    last = JSON.stringify({
      data: records.slice(offset, end),
      next_cursor: end < records.length ? encode(end) : null,
    });
    send(200, last);
  });

  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  return {
    url: `http://127.0.0.1:${port}`,
    requests,
    fail: (...faults) => void queue.push(...faults),
    close: () =>
      new Promise<void>((resolve) => {
        server.closeAllConnections();
        server.close(() => resolve());
      }),
  };
}
