import { expect, it } from 'vitest';
import { api } from '../convex/_generated/api';
import { backend } from './convex-helpers';

it('preserves nested folders privately and rejects invalid paths', async () => {
  const t = backend();
  const owner = t.withIdentity({ subject: 'owner' });
  const upload = (folder: string) => owner.fetch('/notes/upload?filename=index.md&folder=' + encodeURIComponent(folder),
    { method: 'POST', body: '# Index' });
  for (const path of ['../private', 'a//b', '/absolute', 'a\\b', 'a/./b']) {
    expect((await upload(path)).status).toBe(400);
  }
  for (const path of ['research/maths', 'research/AI & ML']) {
    expect((await upload(path)).status).toBe(201);
  }
  const notes = await owner.query(api.notes.list);
  expect(notes.map(n => n.folder).sort()).toEqual(['research/AI & ML', 'research/maths']);
  expect(await t.withIdentity({ subject: 'other' }).query(api.notes.list)).toEqual([]);
  const { id, slug } = notes[0];
  await owner.mutation(api.notes.setPublished, { id, published: true });
  const published = await t.action(api.notes.readPublished, { slug });
  expect(published?.filename).toBe('index.md');
  expect(published).not.toHaveProperty('folder');
});
