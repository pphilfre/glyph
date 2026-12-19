import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { NotesDashboard } from '../src/components/notes-dashboard';
import { Workspace } from '../src/components/workspace';

const state = vi.hoisted(() => ({ notes: [] as unknown, path: '/dashboard', upload: false }));
vi.mock('next/navigation', () => ({
  usePathname: () => state.path, useSearchParams: () => new URLSearchParams(state.upload ? 'upload=1' : ''),
}));
vi.mock('convex/react', () => ({
  useConvexAuth: () => ({ isAuthenticated: true }), useQueries: () => ({ notes: state.notes }),
}));
vi.mock('@clerk/nextjs', () => ({ UserButton: () => null, useAuth: () => ({}) }));

function render(notes: unknown, path = '/dashboard', upload = false) {
  Object.assign(state, { notes, path, upload });
  return renderToStaticMarkup(createElement(Workspace, null, createElement(NotesDashboard)));
}

describe('signed-in workspace', () => {
  it('retains the upload shortcut when the list fails', () => {
    const html = render(new Error(), '/dashboard', true);
    expect(html).toContain('Couldn’t load');
    expect(html).toContain('webkitdirectory');
  });
  it('offers imports on first use without example links', () => {
    const html = render([]);
    expect(html).toContain('webkitdirectory');
    expect(html).toContain('href="/notes/new"');
    expect(html).not.toContain('/p/test');
  });
  it('keeps navigation available while loading', () => {
    expect(render(undefined)).toContain('Loading files');
  });
  it('distinguishes matching filenames and marks the active file during editing', () => {
    const notes = ['research/mathematics', 'research/artificial-intelligence'].map((folder, index) => ({
      folder, filename: 'index.md', id: String(index), title: 'Research index',
      createdAt: 1, updatedAt: 1, published: false, slug: String(index),
    }));
    const html = render(notes, '/notes/1/edit');
    expect(html).toContain('aria-label="Files"');
    expect(html).toContain('research/mathematics/index.md');
    expect(html.match(/href="\/notes\/0"/g)).toHaveLength(2);
    expect(html.match(/href="\/notes\/1"/g)).toHaveLength(2);
    expect(html).toContain('aria-current="page"');
  });
});
