// In-memory checkpoint and sink, for tests and local runs. Already built: don't change this file.
import type { ApiRecord, CheckpointStore, RecordSink } from "./types";

/** Keeps the cursor in memory, and every value saved in `saves`, oldest first. */
export class MemoryCheckpoint implements CheckpointStore {
  saves: Array<string | null> = [];
  constructor(private cursor: string | null = null) {}
  async load(): Promise<string | null> {
    return this.cursor;
  }
  async save(cursor: string | null): Promise<void> {
    this.cursor = cursor;
    this.saves.push(cursor);
  }
}

/** Keeps every record written, in order, and each write call's records in `batches`. */
export class MemorySink implements RecordSink {
  records: ApiRecord[] = [];
  batches: ApiRecord[][] = [];
  async write(records: ApiRecord[]): Promise<void> {
    this.batches.push([...records]);
    this.records.push(...records);
  }
}
