import Link from 'next/link';
import { FileText, Folder } from 'lucide-react';
import type { NoteSummary } from '@/lib/note-types';

type Branch = { folders: Map<string, Branch>; files: NoteSummary[] };

function branch(): Branch {
  return { folders: new Map(), files: [] };
}

function Entries({ node }: { node: Branch }) {
  return <>
    {[...node.folders].sort(([a], [b]) => a.localeCompare(b)).map(([name, child]) =>
      <details key={name} open>
        <summary><Folder size={15} />{name}</summary>
        <div className="tree-children"><Entries node={child} /></div>
      </details>)}
    {node.files.map(note =>
      <Link prefetch={false} href={`/notes/${note.id}`} key={note.id} title={note.title}>
        <FileText size={14} /><span>{note.filename === 'note.md' ? note.title : note.filename}</span>
      </Link>)}
  </>;
}

export function FileTree({ notes }: { notes: NoteSummary[] }) {
  const root = branch();
  for (const note of [...notes].sort((a, b) => a.filename.localeCompare(b.filename))) {
    let node = root;
    for (const part of note.folder?.split('/') ?? []) {
      if (!part) continue;
      const child = node.folders.get(part) ?? branch();
      node.folders.set(part, child);
      node = child;
    }
    node.files.push(note);
  }
  return <nav className="file-tree" aria-label="Files">
    <details open><summary>Files</summary><Entries node={root} /></details>
  </nav>;
}
