'use client';
import { createContext, useContext, useState } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { UserButton } from '@clerk/nextjs';
import { useConvexAuth, useQueries } from 'convex/react';
import { PanelLeft, Palette, Plus, Upload, X, Library } from 'lucide-react';
import { api } from '../../convex/_generated/api';
import type { NoteSummary } from '@/lib/note-types';
import { FileTree } from './file-tree';
import { UploadNote } from './upload-note';

const libraryQuery = { notes: { query: api.notes.list, args: {} } };
const noQueries = {};
const LibraryContext = createContext<NoteSummary[] | undefined | Error>(undefined);
export function useLibrary() {
  return useContext(LibraryContext);
}

export function Workspace({ children }: { children?: React.ReactNode }) {
  const path = usePathname();
  const params = useSearchParams();
  const [collapsed, setCollapsed] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [showUpload, setShowUpload] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const { isAuthenticated, isLoading } = useConvexAuth();
  const result = useQueries(isAuthenticated ? libraryQuery : noQueries);
  const notes: NoteSummary[] | Error | undefined = !isAuthenticated && !isLoading
    ? new Error('Reconnect to load files') : result.notes;
  const id = path.startsWith('/notes/') ? path.split('/')[2] : undefined;
  const current = Array.isArray(notes) && notes.find(note => note.id === id);
  const upload = showUpload ?? (params.get('upload') === '1' || (path === '/dashboard' && Array.isArray(notes) && !notes.length));
  return <LibraryContext.Provider value={notes}>
    <div className={`desk${collapsed ? ' narrow' : ''}${drawer ? ' drawer' : ''}`} onKeyDown={e => { if (e.key === 'Escape') setDrawer(false); }}>
      <a href="#main-content" className="skip-link">Skip to content</a>
      {drawer && <button className="scrim" aria-label="Dismiss files" onClick={() => setDrawer(false)} />}
      <aside id="navigator" aria-label="Workspace" onClick={e => {
        if (e.target instanceof Element && e.target.closest('a')) setDrawer(false);
      }}>
        <div className="desk-brand"><Link href="/dashboard">Glyph<span>.</span></Link>
          <button className="icon-button" aria-label="Close sidebar" onClick={() => { setDrawer(false); if (window.matchMedia('(min-width: 801px)').matches) setCollapsed(true); }}><PanelLeft size={18} /></button>
        </div>
        <Link className="desk-link" href="/dashboard" aria-current={path === '/dashboard' ? 'page' : undefined}><Library size={16} />All notes</Link>
        {Array.isArray(notes) ? <FileTree notes={notes} current={id} /> :
          <p role="status">{notes instanceof Error ? 'Files unavailable' : 'Loading files…'}</p>}
        <div className="desk-foot"><Link href="/settings/appearance"><Palette size={16} />Appearance</Link><UserButton /></div>
      </aside>
      <div className="desk-body">
        <header className="desk-bar">
          <button className="icon-button open-files" aria-label="Open sidebar" aria-controls="navigator" onClick={() => {
            if (window.matchMedia('(max-width: 800px)').matches) setDrawer(true);
            else setCollapsed(false);
          }}><PanelLeft size={18} /></button>
          <span title={current ? current.title : undefined}>{current ? [current.folder, current.filename === 'note.md' ? current.title : current.filename].filter(Boolean).join(' / ') : id === 'new' ? 'New note' : id ? 'Note' : path === '/settings/appearance' ? 'Appearance' : 'Library'}</span>
          <button className="button small" disabled={busy} aria-expanded={upload} onClick={() => setShowUpload(!upload)}>{upload ? <X size={15} /> : <Upload size={15} />}Upload</button>
          <Link className="button small primary" href="/notes/new"><Plus size={16} />New note</Link>
        </header>
        {upload && <UploadNote onBusy={value => { setBusy(value); setShowUpload(true); }} />}
        {children}
      </div>
    </div>
  </LibraryContext.Provider>;
}
