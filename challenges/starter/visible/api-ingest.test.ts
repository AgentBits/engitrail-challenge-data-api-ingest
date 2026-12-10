import { afterEach, expect, it } from "vitest";
import { ingest } from "../../../src/ingest";
import { MemoryCheckpoint, MemorySink } from "../../../src/memory";
import {
  makeRecords,
  startFakeRecordsApi,
  type FakeRecordsApi,
} from "../../../test/support/fake-records-api";

let api: FakeRecordsApi;
afterEach(() => api?.close());
const noSleep = async () => {};

it("pulls every record across pages", async () => {
  api = await startFakeRecordsApi(makeRecords(25));
  const sink = new MemorySink();
  const result = await ingest({
    baseUrl: api.url,
    sink,
    checkpoint: new MemoryCheckpoint(),
    pageSize: 10,
    sleep: noSleep,
  });
  expect(sink.records.map((r) => r.id)).toEqual(makeRecords(25).map((r) => r.id));
  expect(result).toEqual({ pages: 3, written: 25, skipped: 0, retries: 0 });
});

it("retries a 503 after waiting with backoff", async () => {
  api = await startFakeRecordsApi(makeRecords(3));
  api.fail({ status: 503 }, { status: 503 });
  const waits: number[] = [];
  const sink = new MemorySink();
  const result = await ingest({
    baseUrl: api.url,
    sink,
    checkpoint: new MemoryCheckpoint(),
    sleep: async (ms) => void waits.push(ms),
  });
  expect(waits).toEqual([500, 1000]);
  expect(sink.records).toHaveLength(3);
  expect(result.retries).toBe(2);
});

it("saves the cursor after each page", async () => {
  api = await startFakeRecordsApi(makeRecords(5));
  const checkpoint = new MemoryCheckpoint();
  await ingest({
    baseUrl: api.url,
    sink: new MemorySink(),
    checkpoint,
    pageSize: 2,
    sleep: noSleep,
  });
  expect(checkpoint.saves).toHaveLength(3);
  expect(checkpoint.saves[2]).toBeNull();
});
