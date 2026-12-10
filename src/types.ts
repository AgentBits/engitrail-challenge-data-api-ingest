// Shared types for the ingest job. Already built: don't change this file.

/** One record from the API. Every record has a string id; the rest is passed through as it is. */
export interface ApiRecord {
  id: string;
  [key: string]: unknown;
}

/** One page of the API's answer. `next_cursor` is null on the last page. */
export interface Page {
  data: ApiRecord[];
  next_cursor: string | null;
}

/** Where the job keeps its place between runs. null means "start from the beginning". */
export interface CheckpointStore {
  load(): Promise<string | null>;
  save(cursor: string | null): Promise<void>;
}

/** Where the records go (a warehouse table, a file...). */
export interface RecordSink {
  write(records: ApiRecord[]): Promise<void>;
}

/** Waits `ms` milliseconds. Tests pass a fake one, so nothing really sleeps. */
export type Sleep = (ms: number) => Promise<void>;

/** The API answered with a status the job won't (or can't any more) retry. */
export class HttpError extends Error {
  constructor(
    readonly status: number,
    message = `HTTP ${status}`,
  ) {
    super(message);
    this.name = "HttpError";
  }
}
