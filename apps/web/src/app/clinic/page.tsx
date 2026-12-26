import { redirect } from 'next/navigation';
import { getCurrentSession } from '@/lib/auth-server';
import ClinicWorkspace from './ClinicWorkspace';

export default async function ClinicDashboardPage() {
  const session = await getCurrentSession();
  if (!session) {
    redirect('/login');
  }

  return <ClinicWorkspace />;
}
