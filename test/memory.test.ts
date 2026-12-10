import { expect, it } from "vitest";
import { MemoryCheckpoint, MemorySink } from "../src/memory";

it("the memory checkpoint and sink keep what they're given", async () => {
  const checkpoint = new MemoryCheckpoint("abc");
  expect(await checkpoint.load()).toBe("abc");
  await checkpoint.save(null);
  expect(await checkpoint.load()).toBeNull();
  expect(checkpoint.saves).toEqual([null]);
  const sink = new MemorySink();
  await sink.write([{ id: "a" }]);
  await sink.write([{ id: "b" }, { id: "c" }]);
  expect(sink.records.map((r) => r.id)).toEqual(["a", "b", "c"]);
  expect(sink.batches).toHaveLength(2);
});
