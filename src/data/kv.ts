/**
 * Minimal async key-value interface. LocalStore is written against this, not against
 * AsyncStorage directly, so it runs in tests (MemoryKV) and could use SQLite/MMKV later.
 */
export interface KeyValueStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
  getAllKeys(): Promise<readonly string[]>;
  multiGet(keys: readonly string[]): Promise<readonly (readonly [string, string | null])[]>;
}

export class MemoryKV implements KeyValueStorage {
  private m = new Map<string, string>();
  async getItem(k: string) { return this.m.get(k) ?? null; }
  async setItem(k: string, v: string) { this.m.set(k, v); }
  async removeItem(k: string) { this.m.delete(k); }
  async getAllKeys() { return [...this.m.keys()]; }
  async multiGet(keys: readonly string[]) { return keys.map((k) => [k, this.m.get(k) ?? null] as const); }
}
