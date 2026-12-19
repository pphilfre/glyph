import { NotesDashboard } from '@/components/notes-dashboard';

export const metadata = { title: 'Your notes', robots: { index: false, follow: false } };
export default function DashboardPage() {
  return <NotesDashboard />;
}
