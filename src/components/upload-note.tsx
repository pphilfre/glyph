'use client';
import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { FileUp, LoaderCircle, FolderOpen } from 'lucide-react';
import { MAX_NOTE_BYTES, NOTE_EXTENSIONS } from '@/lib/note-source';
import { useAuth } from '@clerk/nextjs';
import { useConvexAuth } from 'convex/react';

async function save(file: File, token: string) {
  const path = file.webkitRelativePath || file.name;
  const params = new URLSearchParams({ filename: file.name });
  if (path.includes('/')) params.set('folder', path.slice(0, path.lastIndexOf('/')));
  const response = await fetch(`${process.env.NEXT_PUBLIC_CONVEX_SITE_URL}/notes/upload?${params}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'text/plain;charset=utf-8' },
    body: file,
    signal: AbortSignal.timeout(90_000),
  });
  const result = await response.json();
  if (response.status !== 201 || !result.id) throw new Error(result.error || 'Upload failed.');
  return result.id as string;
}

export function UploadNote({ onBusy }: { onBusy: (busy: boolean) => void }) {
  const router = useRouter();
  const { getToken } = useAuth();
  const { isAuthenticated, isLoading } = useConvexAuth();
  const input = useRef<HTMLInputElement>(null);
  const folder = useRef<HTMLInputElement>(null);
  const dragDepth = useRef(0);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');

  async function upload(files: File[]) {
    if (busy || !files.length) return;
    setStatus('');
    if (!isAuthenticated) return setError('Sign in to upload notes.');
    if (!process.env.NEXT_PUBLIC_CONVEX_SITE_URL) return setError('Uploads are not configured yet.');
    setBusy(true);
    onBusy(true);
    setError('');
    const failures: string[] = [];
    let saved = 0;
    try {
      for (const [index, file] of files.entries()) {
        const path = file.webkitRelativePath || file.name;
        setStatus(`Uploading ${index + 1} of ${files.length} · ${path}`);
        if (!NOTE_EXTENSIONS.test(file.name) || !file.size || file.size > MAX_NOTE_BYTES) {
          failures.push(`${path} — Choose a supported, non-empty note up to 2 MB.`);
          continue;
        }
        try {
          const token = await getToken();
          if (!token) throw new Error('Sign in again.');
          const id = await save(file, token);
          saved++;
          if (files.length === 1 && !file.webkitRelativePath) {
            setStatus('Opening your editor…');
            router.push(`/notes/${id}/edit`);
            return;
          }
        } catch (err) {
          failures.push(`${path} — ${err instanceof Error ? err.message : 'Upload failed.'}`);
        }
      }
      setStatus(`Saved ${saved} of ${files.length} as private drafts.`);
      setError(failures.join('\n'));
      if (saved) router.refresh();
    } finally {
      setBusy(false);
      onBusy(false);
    }
  }

  return <div className="upload-area">
    <div className={`upload-drop ${dragging ? 'dragging' : ''} ${busy ? 'busy' : ''}`}
      onDragEnter={event => { event.preventDefault(); dragDepth.current++; if (!busy) setDragging(true); }}
      onDragOver={event => event.preventDefault()}
      onDragLeave={event => { event.preventDefault(); if (--dragDepth.current <= 0) setDragging(false); }}
      onDrop={event => {
        event.preventDefault();
        dragDepth.current = 0;
        setDragging(false);
        if (busy) return;
        if (Array.from(event.dataTransfer.items).some(item => item.webkitGetAsEntry?.()?.isDirectory)) {
          setError('Use Choose folder to keep all subfolders.');
          return;
        }
        void upload(Array.from(event.dataTransfer.files));
      }} aria-busy={busy}>
      <span className="upload-symbol">{busy ? <LoaderCircle className="spin" size={26} /> : <FileUp size={26} />}</span>
      <strong>Drop notes here</strong>
      <span>Markdown, MathTeX or LaTeX, up to 2 MB each</span>
      <span aria-live="polite">{status}</span>
      <div className="workspace-actions">
        <button disabled={busy || !isAuthenticated} className="button primary" onClick={() => input.current?.click()}>{isLoading ? 'Connecting…' : 'Choose files'}</button>
        <button disabled={busy || !isAuthenticated} className="button" onClick={() => folder.current?.click()}><FolderOpen size={16} />Choose folder</button>
      </div>
      <small>Folder uploads keep subfolders. Each upload creates new private drafts.</small>
      {!isLoading && !isAuthenticated && <p role="alert">Reload the page to reconnect.</p>}
      <input hidden ref={input} type="file" multiple accept=".md,.markdown,.mtex,.mathtex,.tex" onChange={event => {
        void upload(Array.from(event.target.files ?? []));
        event.target.value = '';
      }} />
      <input hidden ref={folder} type="file" multiple {...{ webkitdirectory: '' }} onChange={event => {
        void upload(Array.from(event.target.files ?? []));
        event.target.value = '';
      }} />
    </div>
    {error && <p className="inline-error" role="alert">{error}</p>}
  </div>;
}
