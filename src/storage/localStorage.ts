/**
 * localStorage implementation of the storage contracts.
 *
 * Saved format: { "version": 1, "data": ... } under a namespaced key such as
 * "car-tracker:my-elantra:services". The version number lets a future release
 * migrate old saved data instead of breaking on it.
 *
 * Saved data is never trusted blindly. It's checked with the same Zod
 * schemas as the config files, because users (or old app versions) can leave
 * anything in localStorage.
 */
import type { z } from 'zod';
import { NotFoundError, type Collection, type DocumentStore, type Unsubscribe } from './repository';

export const STORAGE_VERSION = 1;

/** The part of the browser's Storage API we use. Lets tests pass an in-memory fake. */
export type KeyValueStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export function createMemoryStorage(): KeyValueStorage {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => void map.set(key, value),
    removeItem: (key) => void map.delete(key),
  };
}

/**
 * The browser's localStorage, or an in-memory fallback when it's blocked
 * (some private-browsing modes throw on access). Data then lasts only until
 * the page is closed, but the app still works.
 */
export function getBrowserStorage(): KeyValueStorage {
  try {
    const probe = '__car-tracker-probe__';
    window.localStorage.setItem(probe, probe);
    window.localStorage.removeItem(probe);
    return window.localStorage;
  } catch {
    console.warn('localStorage is unavailable; changes will not be saved.');
    return createMemoryStorage();
  }
}

// ---------------------------------------------------------------------------
// Shared helpers
// ---------------------------------------------------------------------------

type Read = { status: 'missing' } | { status: 'ok'; data: unknown } | { status: 'corrupt' };

function readEnvelope(storage: KeyValueStorage, key: string): Read {
  const raw = storage.getItem(key);
  if (raw === null) return { status: 'missing' };
  try {
    const parsed: unknown = JSON.parse(raw);
    if (
      typeof parsed === 'object' &&
      parsed !== null &&
      'version' in parsed &&
      parsed.version === STORAGE_VERSION &&
      'data' in parsed
    ) {
      return { status: 'ok', data: parsed.data };
    }
  } catch {
    // fall through
  }
  // Unreadable: keep a copy so nothing is lost silently, then start fresh.
  storage.setItem(`${key}:backup`, raw);
  console.warn(`Saved data under "${key}" was unreadable. A backup was kept at "${key}:backup".`);
  return { status: 'corrupt' };
}

function writeEnvelope(storage: KeyValueStorage, key: string, data: unknown) {
  storage.setItem(key, JSON.stringify({ version: STORAGE_VERSION, data }));
}

/**
 * Listeners for one storage key. Notifies on our own writes, and on writes
 * from other tabs via the browser's `storage` event.
 */
function createChangeNotifier(key: string) {
  const listeners = new Set<() => void>();
  const notify = () => listeners.forEach((listener) => listener());

  return {
    notify,
    subscribe(onChange: () => void): Unsubscribe {
      listeners.add(onChange);
      const onStorage = (event: StorageEvent) => {
        if (event.key === key) onChange();
      };
      if (typeof window !== 'undefined') window.addEventListener('storage', onStorage);
      return () => {
        listeners.delete(onChange);
        if (typeof window !== 'undefined') window.removeEventListener('storage', onStorage);
      };
    },
  };
}

// ---------------------------------------------------------------------------
// Collection
// ---------------------------------------------------------------------------

interface CollectionOptions<S extends z.ZodType<{ id: string }>> {
  storage: KeyValueStorage;
  key: string;
  /** Schema for one record. */
  schema: S;
  /** Starting records the first time this key is used (e.g. the config's service history). */
  seed?: z.output<S>[];
  /** Id generator; injectable so tests get predictable ids. */
  newId?: () => string;
  /** Used in error messages, e.g. "Service record". */
  label?: string;
}

export function createLocalCollection<S extends z.ZodType<{ id: string }>>({
  storage,
  key,
  schema,
  seed = [],
  newId = () => crypto.randomUUID(),
  label = 'Record',
}: CollectionOptions<S>): Collection<z.output<S>> {
  type T = z.output<S>;
  const changes = createChangeNotifier(key);

  function load(): T[] {
    const read = readEnvelope(storage, key);
    if (read.status !== 'ok') {
      // First run (or unreadable data): start from the seed.
      // An empty saved list stays empty: deleting everything doesn't bring the seed back.
      writeEnvelope(storage, key, seed);
      return [...seed];
    }
    if (!Array.isArray(read.data)) return [];

    // Keep every valid record; skip (and report) broken ones instead of losing them all.
    const items: T[] = [];
    for (const raw of read.data) {
      const result = schema.safeParse(raw);
      if (result.success) items.push(result.data);
      else console.warn(`Skipped an invalid saved item in "${key}":`, result.error.issues);
    }
    return items;
  }

  function save(items: T[]) {
    writeEnvelope(storage, key, items);
    changes.notify();
  }

  function validate(candidate: unknown): T {
    // Throws a ZodError with field-level messages if invalid; nothing is saved.
    return schema.parse(candidate);
  }

  return {
    async list() {
      return load();
    },
    async add(item) {
      const created = validate({ ...item, id: newId() });
      save([...load(), created]);
      return created;
    },
    async update(id, patch) {
      const items = load();
      const index = items.findIndex((item) => item.id === id);
      if (index === -1) throw new NotFoundError(label, id);
      const updated = validate({ ...items[index], ...patch, id });
      items[index] = updated;
      save(items);
      return updated;
    },
    async remove(id) {
      const items = load();
      const remaining = items.filter((item) => item.id !== id);
      if (remaining.length === items.length) throw new NotFoundError(label, id);
      save(remaining);
    },
    subscribe: changes.subscribe,
  };
}

// ---------------------------------------------------------------------------
// Single document
// ---------------------------------------------------------------------------

interface DocumentOptions<S extends z.ZodTypeAny> {
  storage: KeyValueStorage;
  key: string;
  schema: S;
  /** Value used until something is saved (e.g. the config's default overrides). */
  defaultValue: z.output<S>;
}

export function createLocalDocument<S extends z.ZodTypeAny>({
  storage,
  key,
  schema,
  defaultValue,
}: DocumentOptions<S>): DocumentStore<z.output<S>> {
  const changes = createChangeNotifier(key);

  return {
    async get() {
      const read = readEnvelope(storage, key);
      if (read.status !== 'ok') return defaultValue;
      const result = schema.safeParse(read.data);
      if (result.success) return result.data;
      console.warn(`Saved data under "${key}" was invalid; using defaults.`, result.error.issues);
      return defaultValue;
    },
    async set(value) {
      writeEnvelope(storage, key, schema.parse(value));
      changes.notify();
    },
    subscribe: changes.subscribe,
  };
}
