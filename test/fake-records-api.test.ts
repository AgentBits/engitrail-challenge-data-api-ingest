import { afterEach, expect, it } from "vitest";
import { makeRecords, startFakeRecordsApi, type FakeRecordsApi } from "./support/fake-records-api";

let api: FakeRecordsApi;
afterEach(() => api?.close());

it("the fake API serves pages by cursor and scripted failures", async () => {
  api = await startFakeRecordsApi(makeRecords(5));
  const first = await (await fetch(`${api.url}/records?limit=3`)).json();
  expect(first.data.map((r: { id: string }) => r.id)).toEqual(["r-0001", "r-0002", "r-0003"]);
  const second = await (
    await fetch(`${api.url}/records?limit=3&cursor=${encodeURIComponent(first.next_cursor)}`)
  ).json();
  expect(second.data).toHaveLength(2);
  expect(second.next_cursor).toBeNull();
  api.fail({ status: 503, headers: { "retry-after": "1" } });
  const failed = await fetch(`${api.url}/records?limit=3`);
  expect([failed.status, failed.headers.get("retry-after")]).toEqual([503, "1"]);
  await failed.body?.cancel();
  expect((await fetch(`${api.url}/records?limit=3&cursor=nope`)).status).toBe(400);
  expect(api.requests.map((r) => r.outcome)).toEqual([200, 200, 503, 400]);
});
