import assert from 'node:assert/strict';
import {
  computeTotpAtCounter,
  decryptVaultSecret,
  encryptVaultSecret,
  generateRecoveryCodes,
  generateTotpSecret,
  hashOneTimeToken,
  hashPassword,
  signSessionToken,
  signStepUpToken,
  verifyPassword,
  verifySessionToken,
  verifyStealthGateKey,
  verifyStepUpToken,
  verifyTotpCode,
} from './security';
import {
  evaluatePrescriptionSafety,
  evaluateVitalsRedFlags,
} from '@shifa/shared';

console.log('1. Testing Scrypt Memory-Hard Password Hashing...');
const pwHash = hashPassword('UltraSovereign#2026!Strong');
assert.equal(verifyPassword('UltraSovereign#2026!Strong', pwHash), true);
assert.equal(verifyPassword('WrongPassword#2026!', pwHash), false);

console.log('2. Testing AES-256-GCM Authenticated Vault Encryption...');
const totpSecret = generateTotpSecret();
const enc = encryptVaultSecret(totpSecret);
assert.notEqual(enc, totpSecret);
assert.equal(decryptVaultSecret(enc), totpSecret);

console.log('3. Testing RFC 6238 TOTP 6-digit Verification...');
const liveCode = computeTotpAtCounter(totpSecret, Math.floor(Date.now() / 1000 / 30));
assert.equal(verifyTotpCode(totpSecret, liveCode), true);
assert.equal(verifyTotpCode(totpSecret, '000000') && liveCode !== '000000', false);

console.log('4. Testing Emergency Recovery Codes & Stealth Gate Timing-Safe Check...');
const { plainCodes, codeHashes } = generateRecoveryCodes(8);
assert.equal(plainCodes.length, 8);
assert.equal(codeHashes.includes(hashOneTimeToken(plainCodes[0])), true);
assert.equal(verifyStealthGateKey('wrong-key'), false);
assert.equal(verifyStealthGateKey('sovereign-command-7x9k2m'), true);

console.log('5. Testing Signed Sovereign Session & Step-Up Tokens...');
const sess = signSessionToken({
  sub: 'SOVEREIGN_ULTRA_ADMIN',
  name: 'Owner',
  email: 'owner@shifa.cloud',
  platformRole: 'ULTRA_ADMIN',
  deviceFp: 'fp_123',
});
const verifiedSess = verifySessionToken(sess);
assert.equal(verifiedSess?.platformRole, 'ULTRA_ADMIN');
const stepToken = signStepUpToken('fp_123', 300);
assert.equal(verifyStepUpToken(stepToken, 'fp_123'), true);
assert.equal(verifyStepUpToken(stepToken, 'hijacked_fp'), false);

console.log('6. Testing Clinical Drug Safety (Allergy, Pregnancy & Warfarin Interaction)...');
const warnings = evaluatePrescriptionSafety({
  items: [
    {
      drugId: 'drg_augmentin_1g',
      tradeName: 'Augmentin 1g Tab',
      activeIngredient: 'Amoxicillin + Clavulanic Acid',
      form: 'Tablet',
      dosageTextAr: 'قرص كل 12 ساعة',
      frequency: 'كل 12 ساعة',
      duration: '7 أيام',
    },
    {
      drugId: 'drg_cataflam_50',
      tradeName: 'Cataflam 50mg Tab',
      activeIngredient: 'Diclofenac Potassium',
      form: 'Tablet',
      dosageTextAr: 'قرص عند الألم',
      frequency: 'مرتين',
      duration: '3 أيام',
    },
  ],
  patientAllergies: ['Penicillin'],
  chronicDiseases: ['CKD Renal Stage 2'],
  ongoingMedications: ['Marevan 5mg'],
  isPregnant: true,
});
assert.equal(warnings.length >= 3, true);

console.log('7. Testing Home Vitals Red-Flag Early Warning Engine...');
const rf = evaluateVitalsRedFlags({ systolicBp: 186, diastolicBp: 114, bloodSugarMgDl: 58 });
assert.equal(rf.isRedFlag, true);
assert.equal(rf.reasons.length >= 2, true);

console.log('ALL SECURITY & CLINICAL VERIFICATION TESTS PASSED!');
