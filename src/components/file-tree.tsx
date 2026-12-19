import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronRight, FileText, Folder, Search } from 'lucide-react';
import type { NoteSummary } from '@/lib/note-types';

type Branch = { folders: Map<string, Branch>; files: NoteSummary[] };
function branch(): Branch {
  return { folders: new Map(), files: [] };
}

export function buildTree(notes: NoteSummary[]) {
  const root = branch();
  for (const note of [...notes].sort((a, b) => a.filename.localeCompare(b.filename))) {
    let node = root;
    for (const part of (note.folder ?? '').split('/').filter(Boolean)) {
      const child = node.folders.get(part) ?? branch();
      node.folders.set(part, child);
      node = child;
    }
    node.files.push(note);
  }
  return root;
}

function Entries({ node, current, depth = 0 }: { node: Branch; current?: string; depth?: number }) {
  return <>
    {[...node.folders].sort(([a], [b]) => a.localeCompare(b)).map(([name, child]) =>
      <details key={name} open={depth === 0}>
        <summary title={name}><ChevronRight size={13} /><Folder size={15} /><span>{name}</span></summary>
        <div><Entries node={child} current={current} depth={depth + 1} /></div>
      </details>)}
    {node.files.map(note =>
      <Link href={`/notes/${note.id}`} key={note.id} aria-current={note.id === current ? 'page' : undefined}
        title={`${note.title} · ${note.filename}`}>
        <FileText size={14} /><span>{note.filename === 'note.md' ? note.title : note.filename.replace(/\.[^.]+$/, '')}</span>
      </Link>)}
  </>;
}

export function FileTree({ notes, current }: { notes: NoteSummary[]; current?: string }) {
  const tree = useMemo(() => buildTree(notes), [notes]);
  const [query, setQuery] = useState('');
  const ready = notes.length > 0;
  const nav = useRef<HTMLElement>(null);
  useEffect(() => {
    const list = nav.current;
    const active = list?.querySelector<HTMLElement>('[aria-current]');
    if (!list || !active) return;
    for (let parent = active.parentElement; parent && parent !== list; parent = parent.parentElement) {
      if (parent instanceof HTMLDetailsElement) parent.open = true;
    }
    const bounds = list.getBoundingClientRect();
    const row = active.getBoundingClientRect();
    if (row.top < bounds.top || row.bottom > bounds.bottom) list.scrollTop += row.top - bounds.top - bounds.height / 2;
  }, [current, ready]);
  const matches = query && notes.filter(n => `${n.title} ${n.folder}/${n.filename}`.toLowerCase().includes(query.toLowerCase()));
  return <>
    <label className="desk-search"><Search size={15} /><input type="search" placeholder="Find a file" aria-label="Find a file" value={query} onChange={e => setQuery(e.target.value)} /></label>
    <nav className="files" ref={nav} aria-label="Files">
      {matches ? matches.length ? matches.map(n => <Link key={n.id} href={`/notes/${n.id}`} aria-current={n.id === current ? 'page' : undefined}>
        <FileText size={14} /><span>{n.title}<small>{n.folder}/{n.filename}</small></span></Link>) : <p>No matches</p> : null}
      <div hidden={!!query}><Entries node={tree} current={current} /></div>
    </nav>
  </>;
}
