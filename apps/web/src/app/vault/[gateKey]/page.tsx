import { notFound } from 'next/navigation';
import { verifyStealthGateKey } from '@shifa/db';
import VaultClient from './VaultClient';

export default async function SovereignStealthVaultPage(props: {
  params: Promise<{ gateKey: string }>;
}) {
  const { gateKey } = await props.params;
  // Stealth Gateway: any unauthorized or guessed path returns true 404 Not Found!
  if (!verifyStealthGateKey(gateKey)) {
    notFound();
  }

  return <VaultClient gateKey={gateKey} />;
}
