import '../../(workspace)/workspace.css';
import { Workspace } from '@/components/workspace';
import { Shell } from '@/components/shell';
import { Appearance } from '@/components/appearance';
import { userId } from '@/lib/auth';
export const metadata = { title: 'Appearance', robots: { index: false, follow: false } };
export default async function AppearancePage() {
  if (await userId()) return <Workspace><Appearance /></Workspace>;
  return <Shell active="appearance"><Appearance /></Shell>;
}
