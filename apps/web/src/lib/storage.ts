import { z } from 'zod';

const MAX_BYTES = 64 * 1024;

export interface VersionedStore<T> {
  read(): T | null;
  write(value: T): boolean;
  clear(): void;
  readonly available: boolean;
}

function storageAvailable(): boolean {
  try {
    const k = '__rizal_probe__';
    window.localStorage.setItem(k, '1');
    window.localStorage.removeItem(k);
    return true;
  } catch {
    return false;
  }
}

/**
 * Namespaced, schema-versioned LocalStorage entry. Blocked storage, quota errors, malformed JSON
 * and schema mismatches all degrade to "nothing saved" instead of throwing.
 */
export function createStore<T>(key: string, schemaVersion: number, schema: z.ZodType<T>): VersionedStore<T> {
  const wrapper = z.object({ schemaVersion: z.literal(schemaVersion), updatedAt: z.string(), value: schema });
  let available: boolean | null = null;
  const isAvailable = () => (available ??= typeof window !== 'undefined' && storageAvailable());
  return {
    get available() {
      return isAvailable();
    },
    read() {
      if (!isAvailable()) return null;
      try {
        const raw = window.localStorage.getItem(key);
        if (!raw || raw.length > MAX_BYTES) return null;
        const parsed = wrapper.safeParse(JSON.parse(raw));
        return parsed.success ? (parsed.data.value as T) : null;
      } catch {
        return null;
      }
    },
    write(value) {
      if (!isAvailable()) return false;
      try {
        const raw = JSON.stringify({ schemaVersion, updatedAt: new Date().toISOString(), value });
        if (raw.length > MAX_BYTES) return false;
        window.localStorage.setItem(key, raw);
        return true;
      } catch {
        return false;
      }
    },
    clear() {
      try {
        window.localStorage.removeItem(key);
      } catch {
        /* storage unavailable: nothing to clear */
      }
    },
  };
}
