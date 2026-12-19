import { requireUser } from '@/lib/auth';
import { Workspace } from '@/components/workspace';
import './workspace.css';

export default async function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  const owner = await requireUser();
  return <Workspace key={owner}>{children}</Workspace>;
}
