import { notFound } from 'next/navigation';
import { getStealthGateKey } from '@shifa/db';
import { getCurrentSession } from '@/lib/auth-server';
import VaultClient from '../vault/[gateKey]/VaultClient';

/**
 * Dedicated Supreme Executive Portal (/ultra-admin):
 * Accessible ONLY when an authenticated ULTRA_ADMIN session cookie is active;
 * returns genuine 404 Not Found to every unauthenticated visitor to preserve Stealth Mode!
 */
export default async function UltraAdminExecutivePortalPage() {
  const session = await getCurrentSession();
  if (!session || session.platformRole !== 'ULTRA_ADMIN' || session.sub !== 'SOVEREIGN_ULTRA_ADMIN') {
    notFound();
  }

  return <VaultClient gateKey={getStealthGateKey()} />;
}
