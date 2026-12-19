import { httpRouter } from 'convex/server';
import { httpAction } from './_generated/server';
import { internal } from './_generated/api';
import { MAX_NOTE_BYTES, NOTE_EXTENSIONS, validateSource, sourceTitle } from '../src/lib/note-source';
import { convertLatex } from '../src/lib/latex-import';

// Requests use explicit bearer tokens, never ambient cookies.
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Authorization, Content-Type',
  'Cache-Control': 'no-store',
};
const json = (body: unknown, status: number) => Response.json(body, { status, headers: cors });

export const upload = httpAction(async (ctx, request) => {
  if (!await ctx.auth.getUserIdentity()) return json({ error: 'Sign in before uploading a note.' }, 401);
  const params = new URL(request.url).searchParams;
  const folder = params.get('folder') ?? '';
  const parts = folder.split('/');
  if (folder && (folder.length > 1024 || parts.length > 64 ||
    parts.some(part => !part.trim() || part === '.' || part === '..' || /[\\\u0000-\u001f]/.test(part)))) {
    return json({ error: 'Choose a folder with a valid relative path.' }, 400);
  }
  let filename = params.get('filename') ?? '';
  if (!NOTE_EXTENSIONS.test(filename) || filename.length > 240 || /[/\\\u0000-\u001f]/.test(filename)) {
    return json({ error: 'Choose a .md, .markdown, .mtex, .mathtex or .tex file.' }, 400);
  }
  const reader = request.body?.getReader();
  if (!reader) return json({ error: 'Choose a non-empty note file.' }, 400);
  const chunks: Uint8Array<ArrayBuffer>[] = [];
  let size = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_NOTE_BYTES) {
      await reader.cancel();
      return json({ error: 'Choose a file up to 2 MB.' }, 413);
    }
    chunks.push(new Uint8Array(value));
  }
  let blob = new Blob(chunks, { type: 'text/plain;charset=utf-8' });
  let source: string;
  try {
    source = new TextDecoder('utf-8', { fatal: true }).decode(await blob.arrayBuffer());
    if (/\.tex$/i.test(filename)) {
      source = convertLatex(source).source;
      filename = filename.replace(/\.tex$/i, '.md');
      blob = new Blob([source], { type: 'text/plain;charset=utf-8' });
      if (blob.size > MAX_NOTE_BYTES) return json({ error: 'The converted note exceeds 2 MB. Split the TeX file into smaller notes.' }, 413);
    }
    validateSource(source);
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : 'Choose a UTF-8 text note.' }, 400);
  }
  const sourceStorageId = await ctx.storage.store(blob);
  try {
    const id = await ctx.runMutation(internal.notes.create, { sourceStorageId, filename, folder, title: sourceTitle(source, filename) });
    return json({ id }, 201);
  } catch (error) {
    await ctx.storage.delete(sourceStorageId);
    console.error('Note creation failed', error);
    return json({ error: 'Your note could not be saved. Please try again.' }, 503);
  }
});

const http = httpRouter();
http.route({ path: '/notes/upload', method: 'POST', handler: upload });
http.route({ path: '/notes/upload', method: 'OPTIONS', handler: httpAction(async () => new Response(null, { status: 204, headers: cors })) });
export default http;
