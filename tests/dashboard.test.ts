import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { NotesDashboard } from '../src/components/notes-dashboard';

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn(), replace: vi.fn() }) }));
vi.mock('@/components/upload-note', () => ({
  UploadNote: () => createElement('div', { 'data-testid': 'upload' }, 'Choose a file'),
}));

describe('dashboard upload availability', () => {
  it('opens the sidebar upload link even when the notes query failed', () => {
    const html = renderToStaticMarkup(createElement(NotesDashboard, { notes: [], loadError: true, showUpload: true }));
    expect(html).toContain('data-testid="upload"');
    expect(html).toContain('Your notes couldn’t be loaded');
    expect(html).toContain('Try again');
    expect(html).toContain('Close upload');
  });

  it('offers an upload button when the notes query failed', () => {
    const html = renderToStaticMarkup(createElement(NotesDashboard, { notes: [], loadError: true, showUpload: false }));
    expect(html).toContain('Upload note');
    expect(html).not.toContain('data-testid="upload"');
    expect(html).not.toContain('Take a look at an example');
  });

  it('automatically offers upload for a successfully loaded empty workspace', () => {
    const html = renderToStaticMarkup(createElement(NotesDashboard, { notes: [], loadError: false, showUpload: false }));
    expect(html).toContain('data-testid="upload"');
    expect(html).not.toContain('Your notes couldn’t be loaded');
    expect(html).toContain('href="/notes/new"');
    expect(html).toContain('Create note');
  });
});

it('groups matching filenames under their own folders and links to each note', () => {
  const notes = ['research/mathematics', 'research/artificial-intelligence'].map((folder, index) => ({
    folder, filename: 'index.md', id: String(index), title: 'Research index',
    createdAt: 1, updatedAt: 1, published: false, slug: String(index),
  })) as Parameters<typeof NotesDashboard>[0]['notes'];
  const html = renderToStaticMarkup(createElement(NotesDashboard, { notes, loadError: false, showUpload: false }));
  expect(html).toContain('aria-label="Files"');
  expect(html).toContain('research/mathematics/index.md');
  expect(html.match(/href="\/notes\/0"/g)).toHaveLength(2);
  expect(html.match(/href="\/notes\/1"/g)).toHaveLength(2);
});
