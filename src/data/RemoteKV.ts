/**
 * Key-value storage backed by the user's account (a server table), with an in-memory copy.
 *
 * LocalStore runs on top of this unchanged, so all of its behaviour (soft deletes, snapshots,
 * per-workout records) carries over. On open, all of the user's rows are loaded into memory;
 * reads are instant, and writes update memory immediately and are sent to the server in the
 * background (coalesced per key, retried with backoff). Nothing is written to the device.
 */
import type { KeyValueStorage } from './kv.ts';

/** What RemoteKV needs from a server. Values are JSON text. */
export interface KVBackend {
  loadAll(): Promise<{ key: string; value: string }[]>;
  put(key: string, value: string): Promise<void>;
  remove(key: string): Promise<void>;
}

export type SyncStatus = 'saved' | 'saving' | 'retrying';

export class RemoteKV implements KeyValueStorage {
  private data = new Map<string, string>();
  /** Latest value waiting to be sent for each key (`null` = delete). */
  private pending = new Map<string, string | null>();
  private flushing: Promise<void> | null = null;
  private listeners = new Set<(s: SyncStatus) => void>();
  private status: SyncStatus = 'saved';
  private backend: KVBackend;
  private sleep: (ms: number) => Promise<void>;

  private constructor(backend: KVBackend, sleep: (ms: number) => Promise<void>) {
    this.backend = backend;
    this.sleep = sleep;
  }

  static async open(backend: KVBackend, sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))): Promise<RemoteKV> {
    const kv = new RemoteKV(backend, sleep);
    for (const row of await backend.loadAll()) kv.data.set(row.key, row.value);
    return kv;
  }

  /* ---------- KeyValueStorage ---------- */
  async getItem(k: string) { return this.data.get(k) ?? null; }
  async setItem(k: string, v: string) { this.data.set(k, v); this.enqueue(k, v); }
  async removeItem(k: string) { this.data.delete(k); this.enqueue(k, null); }
  async getAllKeys() { return [...this.data.keys()]; }
  async multiGet(keys: readonly string[]) { return keys.map((k) => [k, this.data.get(k) ?? null] as const); }

  /* ---------- sync ---------- */
  get syncStatus(): SyncStatus { return this.status; }
  get pendingCount(): number { return this.pending.size; }

  onStatus(l: (s: SyncStatus) => void): () => void {
    this.listeners.add(l);
    return () => { this.listeners.delete(l); };
  }

  /** Resolves once everything written so far has reached the server. */
  async flush(): Promise<void> {
    while (this.pending.size || this.flushing) {
      if (!this.flushing) this.flushing = this.run().finally(() => { this.flushing = null; });
      await this.flushing;
    }
  }

  private setStatus(s: SyncStatus) {
    if (s === this.status) return;
    this.status = s;
    for (const l of this.listeners) { try { l(s); } catch { /* ignore */ } }
  }

  private enqueue(k: string, v: string | null) {
    this.pending.set(k, v);
    if (!this.flushing) this.flushing = this.run().finally(() => { this.flushing = null; });
  }

  private async run(): Promise<void> {
    let delay = 1000;
    while (this.pending.size) {
      this.setStatus(this.status === 'retrying' ? 'retrying' : 'saving');
      const [k, v] = this.pending.entries().next().value as [string, string | null];
      this.pending.delete(k);
      try {
        if (v == null) await this.backend.remove(k); else await this.backend.put(k, v);
        delay = 1000;
        if (this.status === 'retrying') this.setStatus('saving');
      } catch {
        // Put it back unless a newer value was queued meanwhile, then back off and retry.
        if (!this.pending.has(k)) this.pending.set(k, v);
        this.setStatus('retrying');
        await this.sleep(delay);
        delay = Math.min(delay * 2, 30000);
      }
    }
    this.setStatus('saved');
  }
}
