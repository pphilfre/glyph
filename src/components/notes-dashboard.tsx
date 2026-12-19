'use client';
import Link from 'next/link';
import { useState } from 'react';
import { FileText, Search } from 'lucide-react';
import { useLibrary } from './workspace';

export function NotesDashboard() {
  const notes = useLibrary();
  const [query, setQuery] = useState('');
  if (notes instanceof Error) return <main id="main-content" className="state-message" role="alert">
    <h1>Couldn’t load your notes</h1><button className="button" onClick={() => location.reload()}>Reconnect</button>
  </main>;
  if (!notes) return <main id="main-content" className="workspace" role="status">Loading notes…</main>;
  const filtered = notes.filter(n => `${n.title} ${n.folder}/${n.filename}`.toLowerCase().includes(query.toLowerCase()))
    .sort((a, b) => b.updatedAt - a.updatedAt);
  return <main id="main-content" className="workspace library">
    <div className="workspace-heading"><h1>All notes</h1>
      {!!notes.length && <label className="desk-search"><Search size={16} /><input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Search notes" aria-label="Search notes" /></label>}
    </div>
    {!notes.length ? <p>Create a note or upload a folder to get started.</p> : <>
      <div className="list-toolbar"><span>{filtered.length} {filtered.length === 1 ? 'note' : 'notes'}</span><span>Last updated</span></div>
      {filtered.map(n => <Link className="note-row" href={`/notes/${n.id}`} key={n.id}>
        <FileText size={18} /><div className="note-row-title"><strong>{n.title}</strong>
          <span>{n.folder && n.folder + '/'}{n.filename}</span></div>
        <span className={`note-status ${n.published ? 'published' : ''}`}>{n.published ? 'Published' : 'Private'}</span>
        <time dateTime={new Date(n.updatedAt).toISOString()}>{new Date(n.updatedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })}</time>
      </Link>)}
      {!filtered.length && <button className="text-button" onClick={() => setQuery('')}>No matches · Clear search</button>}
    </>}
  </main>;
}
