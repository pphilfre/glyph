import { notFound } from 'next/navigation';
import { requireConvexToken } from '@/lib/auth';
import { fetchAction, fetchQuery } from 'convex/nextjs';
import { api } from '../../../../../convex/_generated/api';
import { renderNote } from '@/lib/rendering';
import type { RenderedNote } from '@/lib/note-types';
import { Reader } from '@/components/document/reader';
import { NoteActions } from '@/components/document/note-actions';

export const metadata = { title: 'Note preview', robots: { index: false, follow: false } };

// Keep only small rendered documents in this worker. Always verify access and
// the current revision in Convex before serving a cached private document.
const previews = new Map<string, { revision: number; document: RenderedNote; expires: number }>();

async function loadPreview(id: string, token: string) {
  const cached = previews.get(id);
  if (cached && cached.expires > Date.now()) {
    const note = await fetchQuery(api.notes.getOwned, { id }, { token });
    if (!note) return null;
    if (cached.revision === note.updatedAt) return { note, document: cached.document };
  }
  const result = await fetchAction(api.notes.readOwned, { id, preview: true }, { token }).catch(error => {
    // A rolling deploy may still have the previous Convex argument validator.
    if (!/extra field .?preview/i.test(String(error))) throw error;
    return fetchAction(api.notes.readOwned, { id }, { token });
  });
  if (!result) return null;
  const { note, source } = result;
  const document = await renderNote(source, note.filename);
  previews.delete(id);
  if (note.updatedAt && document.html.length < 500_000) {
    if (previews.size >= 32) previews.delete(previews.keys().next().value!);
    previews.set(id, { revision: note.updatedAt, document, expires: Date.now() + 300_000 });
  }
  return { note, document };
}

export default async function NotePreview({ params }: PageProps<'/notes/[id]'>) {
  const token = await requireConvexToken();
  const result = await loadPreview((await params).id, token);
  if (!result) notFound();
  return <Reader document={result.document} preview actions={<NoteActions key={result.note.id} note={result.note} />} />;
}
