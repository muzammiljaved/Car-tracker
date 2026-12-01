/**
 * Storage contracts.
 *
 * Pages and hooks only know these interfaces, never *where* data lives.
 * Today the implementation is localStorage (./localStorage.ts). Moving to a
 * real database later means writing one more implementation of these same
 * interfaces (e.g. a Supabase version) and switching it in ./index.ts.
 *
 * Every method returns a Promise even though localStorage is synchronous,
 * because a network database won't be. Callers already `await`, so nothing
 * changes for them when the database arrives.
 */

export type Unsubscribe = () => void;

/** A list of records with ids, e.g. the service log or the wishlist. */
export interface Collection<T extends { id: string }> {
  list(): Promise<T[]>;
  /** Saves a new record. The store assigns the id. */
  add(item: Omit<T, 'id'>): Promise<T>;
  update(id: string, changes: Partial<Omit<T, 'id'>>): Promise<T>;
  remove(id: string): Promise<void>;
  /** Runs `onChange` whenever the data changes (here, or in another browser tab). */
  subscribe(onChange: () => void): Unsubscribe;
}

/** A single saved value, e.g. the owner's custom schedule intervals. */
export interface DocumentStore<T> {
  get(): Promise<T>;
  set(value: T): Promise<void>;
  subscribe(onChange: () => void): Unsubscribe;
}

export class NotFoundError extends Error {
  constructor(what: string, id: string) {
    super(`${what} "${id}" not found`);
    this.name = 'NotFoundError';
  }
}
