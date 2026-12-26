import {
  buildOtpAuthUri,
  computeDeviceFingerprint,
  computeTotpAtCounter,
  generateTotpSecret,
  getStealthGateKey,
} from './security';
import {
  bootstrapSovereignUltraAdmin,
  getOrCreateBootstrapToken,
  getUltraVaultPublicStatus,
} from './repository';

/**
 * CLI Sovereign Initializer (`npm run ultra:bootstrap -- <email> <password>`)
 * Never stores hardcoded credentials in source code.
 */
async function main() {
  const status = await getUltraVaultPublicStatus();
  const stealthKey = getStealthGateKey();
  if (status.isBootstrapped) {
    console.log('================================================================');
    console.log('Sovereign Ultra Admin is ALREADY bootstrapped and immutably locked.');
    console.log(`Stealth Vault Path: /vault/${stealthKey}`);
    console.log('================================================================');
    return;
  }

  const email = process.argv[2];
  const password = process.argv[3];
  const bootstrapToken = getOrCreateBootstrapToken();

  if (!email || !password) {
    console.log('================================================================');
    console.log('ShifaCloud Sovereign Ultra Admin Bootstrap Helper');
    console.log('----------------------------------------------------------------');
    console.log(`1) Web Stealth Setup URL : http://localhost:3000/vault/${stealthKey}`);
    console.log(`2) One-Time Setup Token  : ${bootstrapToken}`);
    console.log('   (Or run via CLI: npm.cmd run ultra:bootstrap -- owner@domain.com "StrongPass#2026!")');
    console.log('================================================================');
    return;
  }

  const totpSecret = generateTotpSecret();
  const liveCode = computeTotpAtCounter(totpSecret, Math.floor(Date.now() / 1000 / 30));
  const otpUri = buildOtpAuthUri({ secretBase32: totpSecret, accountLabel: email });

  const { recoveryCodesPlain } = await bootstrapSovereignUltraAdmin({
    bootstrapToken,
    username: email.split('@')[0],
    email,
    displayName: 'Ultra Admin (Platform Founder)',
    password,
    totpSecretBase32: totpSecret,
    totpVerificationCode: liveCode,
    deviceFingerprint: computeDeviceFingerprint('CLI-Bootstrap'),
    deviceLabel: 'Founder CLI Bootstrap Machine',
    ipAddress: '127.0.0.1',
    userAgent: 'Node-CLI',
  });

  console.log('================================================================');
  console.log('SOVEREIGN ULTRA ADMIN BOOTSTRAPPED & IMMUTABLY LOCKED!');
  console.log('SAVE THESE CREDENTIALS SECURELY — SHOWN ONCE ONLY:');
  console.log('----------------------------------------------------------------');
  console.log(`Stealth Vault URL : http://localhost:3000/vault/${stealthKey}`);
  console.log(`Email             : ${email}`);
  console.log(`TOTP Secret Key   : ${totpSecret}`);
  console.log(`Authenticator URI : ${otpUri}`);
  console.log(`Recovery Codes    :\n  ${recoveryCodesPlain.join('\n  ')}`);
  console.log('================================================================');
}

main().catch((err) => {
  console.error('Bootstrap Error:', err);
  process.exit(1);
});
