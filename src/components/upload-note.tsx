'use client';
import { useRef, useState } from 'react';
import { FileUp, FolderOpen } from 'lucide-react';
import { MAX_NOTE_BYTES, NOTE_EXTENSIONS } from '@/lib/note-limits';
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
  const { getToken } = useAuth();
  const { isAuthenticated, isLoading } = useConvexAuth();
  const input = useRef<HTMLInputElement>(null);
  const folder = useRef<HTMLInputElement>(null);
  const dragDepth = useRef(0);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [status, setStatus] = useState('');
  const [errors, setErrors] = useState<string[]>([]);

  async function upload(files: File[]) {
    if (busy || !files.length) return;
    if (!isAuthenticated) return setErrors(['Sign in to upload notes.']);
    if (!process.env.NEXT_PUBLIC_CONVEX_SITE_URL) return setErrors(['Uploads are not configured.']);
    setBusy(true);
    onBusy(true);
    setErrors([]);
    setProgress({ done: 0, total: files.length });
    const failures: string[] = [];
    const queue = files.values();
    let done = 0;
    async function worker() {
      for (const file of queue) {
        try {
          if (!NOTE_EXTENSIONS.test(file.name) || !file.size || file.size > MAX_NOTE_BYTES) {
            throw new Error('Choose a supported, non-empty note up to 2 MB.');
          }
          const token = await getToken();
          if (!token) throw new Error('Sign in again.');
          await save(file, token);
        } catch (err) {
          failures.push(`${file.webkitRelativePath || file.name} — ${err instanceof Error ? err.message : 'Upload failed.'}`);
        } finally {
          setProgress({ done: ++done, total: files.length });
        }
      }
    }
    try {
      await Promise.all(Array.from({ length: Math.min(3, files.length) }, worker));
      setStatus(`Saved ${done - failures.length} of ${done} privately`);
      setErrors(failures);
    } finally {
      setBusy(false);
      onBusy(false);
    }
  }

  function pick(event: React.ChangeEvent<HTMLInputElement>) {
    void upload(Array.from(event.target.files ?? []));
    event.target.value = '';
  }

  return <section className="import-panel" aria-label="Upload notes">
    <div className={`import-row${dragging ? ' dragging' : ''}`} aria-busy={busy}
      onDragEnter={e => { e.preventDefault(); dragDepth.current++; if (!busy) setDragging(true); }}
      onDragOver={e => e.preventDefault()}
      onDragLeave={() => { if (--dragDepth.current <= 0) setDragging(false); }}
      onDrop={e => {
        e.preventDefault();
        dragDepth.current = 0;
        setDragging(false);
        if (busy) return;
        if (Array.from(e.dataTransfer.items).some(item => item.webkitGetAsEntry?.()?.isDirectory)) {
          setErrors(['Choose Folder to include subfolders.']);
          return;
        }
        void upload(Array.from(e.dataTransfer.files));
      }}>
      {busy ? <>
        <progress aria-label="Upload progress" max={progress.total} value={progress.done} />
        <span role="status">Uploading {progress.done} / {progress.total}</span>
      </> : <>
        <button disabled={!isAuthenticated} className="button small" onClick={() => input.current?.click()}><FileUp size={15} />Files</button>
        <button disabled={!isAuthenticated} className="button small" onClick={() => folder.current?.click()}><FolderOpen size={15} />Folder</button>
        <span role="status">{status || (isLoading ? 'Connecting…' : !isAuthenticated ? 'Reconnect to upload' : 'Drop Markdown, MathTeX or LaTeX files · 2 MB each')}</span>
      </>}
      <input hidden ref={input} type="file" multiple accept=".md,.markdown,.mtex,.mathtex,.tex" onChange={pick} />
      <input hidden ref={folder} type="file" multiple {...{ webkitdirectory: '' }} onChange={pick} />
    </div>
    {!!errors.length && <details open={errors.length === 1} className="upload-errors">
      <summary>Upload issues ({errors.length})</summary><p role="alert">{errors.join('\n')}</p>
    </details>}
  </section>;
}
