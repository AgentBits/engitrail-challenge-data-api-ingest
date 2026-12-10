// The ingest job: every page, every record once, and a checkpoint after each page.
import { getWithRetry } from "./http";
import type { CheckpointStore, Page, RecordSink, Sleep } from "./types";

export interface IngestOptions {
  /** The API's base URL, for example "http://127.0.0.1:53121". Pages are at `${baseUrl}/records`. */
  baseUrl: string;
  sink: RecordSink;
  checkpoint: CheckpointStore;
  /** Records a page, sent as `limit`. Default 100. */
  pageSize?: number;
  /** Default: a real wait with setTimeout. */
  sleep?: Sleep;
  /** Retries for each request after the first try. Default 5. */
  maxRetries?: number;
  /** Default 500. */
  baseDelayMs?: number;
  /** Default 30000. */
  maxDelayMs?: number;
}

export interface IngestResult {
  pages: number; // pages received (a page served twice counts twice)
  written: number; // records written to the sink in this run
  skipped: number; // records skipped because their id was already written in this run
  retries: number; // retries in this run, over all requests
}

/**
 * Build me. Pulls every record, starting from the saved checkpoint.
 *
 * Hints:
 * - Start from await checkpoint.load(). Request `${baseUrl}/records?limit=N`, plus
 *   `&cursor=<cursor, URL-encoded>` when there's a cursor.
 * - For each page: drop records whose id this run has already written (and repeats within the
 *   page), write the new ones to the sink (skip the call when there are none), then save the page's
 *   next_cursor to the checkpoint. Stop after saving a null next_cursor.
 */
export async function ingest(options: IngestOptions): Promise<IngestResult> {
  throw new Error("ingest isn't built yet");
}
