import { beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { createLocalCollection, createLocalDocument, createMemoryStorage } from './localStorage';
import { NotFoundError } from './repository';

const noteSchema = z.object({ id: z.string(), text: z.string().min(1), miles: z.number() });
type Note = z.infer<typeof noteSchema>;

const KEY = 'test:notes';
const SEED: Note[] = [{ id: 'seed-1', text: 'from config', miles: 100 }];

function setup(storage = createMemoryStorage()) {
  let n = 0;
  const notes = createLocalCollection({
    storage,
    key: KEY,
    schema: noteSchema,
    seed: SEED,
    newId: () => `id-${++n}`,
    label: 'Note',
  });
  return { storage, notes };
}

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

describe('local collection', () => {
  it('starts from the seed on first use and saves it', async () => {
    const { storage, notes } = setup();
    expect(await notes.list()).toEqual(SEED);
    expect(JSON.parse(storage.getItem(KEY)!)).toEqual({ version: 1, data: SEED });
  });

  it('adds, updates and removes records', async () => {
    const { notes } = setup();
    const added = await notes.add({ text: 'new', miles: 5 });
    expect(added.id).toBe('id-1');

    await notes.update('id-1', { text: 'edited' });
    expect((await notes.list()).find((n) => n.id === 'id-1')?.text).toBe('edited');

    await notes.remove('seed-1');
    expect((await notes.list()).map((n) => n.id)).toEqual(['id-1']);
  });

  it('keeps data between instances (like reloading the page)', async () => {
    const { storage, notes } = setup();
    await notes.add({ text: 'persisted', miles: 1 });
    const reopened = setup(storage).notes;
    expect(await reopened.list()).toHaveLength(2);
  });

  it('does not bring the seed back after everything is deleted', async () => {
    const { storage, notes } = setup();
    await notes.remove('seed-1');
    expect(await setup(storage).notes.list()).toEqual([]);
  });

  it('rejects invalid data and saves nothing', async () => {
    const { notes } = setup();
    await expect(notes.add({ text: '', miles: 5 })).rejects.toThrow();
    await expect(notes.update('seed-1', { miles: 'lots' as unknown as number })).rejects.toThrow();
    expect(await notes.list()).toEqual(SEED);
  });

  it('throws NotFoundError for unknown ids', async () => {
    const { notes } = setup();
    await expect(notes.update('nope', { text: 'x' })).rejects.toBeInstanceOf(NotFoundError);
    await expect(notes.remove('nope')).rejects.toBeInstanceOf(NotFoundError);
  });

  it('skips individual broken records but keeps the valid ones', async () => {
    const storage = createMemoryStorage();
    storage.setItem(KEY, JSON.stringify({ version: 1, data: [SEED[0], { id: 'bad', text: 42 }] }));
    expect(await setup(storage).notes.list()).toEqual(SEED);
  });

  it('backs up unreadable data before starting fresh', async () => {
    const storage = createMemoryStorage();
    storage.setItem(KEY, '{not json');
    expect(await setup(storage).notes.list()).toEqual(SEED);
    expect(storage.getItem(`${KEY}:backup`)).toBe('{not json');
  });

  it('notifies subscribers on change and stops after unsubscribe', async () => {
    const { notes } = setup();
    const onChange = vi.fn();
    const unsubscribe = notes.subscribe(onChange);
    await notes.add({ text: 'a', miles: 1 });
    expect(onChange).toHaveBeenCalledTimes(1);
    unsubscribe();
    await notes.add({ text: 'b', miles: 2 });
    expect(onChange).toHaveBeenCalledTimes(1);
  });
});

describe('local document', () => {
  const schema = z.record(z.object({ intervalMi: z.number().positive() }));
  const make = (storage = createMemoryStorage()) =>
    createLocalDocument({
      storage,
      key: 'test:overrides',
      schema,
      defaultValue: { oil: { intervalMi: 7500 } },
    });

  it('returns the default until something is saved', async () => {
    expect(await make().get()).toEqual({ oil: { intervalMi: 7500 } });
  });

  it('saves and reads back a value', async () => {
    const storage = createMemoryStorage();
    await make(storage).set({ oil: { intervalMi: 6000 } });
    expect(await make(storage).get()).toEqual({ oil: { intervalMi: 6000 } });
  });

  it('refuses invalid values', async () => {
    await expect(make().set({ oil: { intervalMi: -1 } })).rejects.toThrow();
  });
});
