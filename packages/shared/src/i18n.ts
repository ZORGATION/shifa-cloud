import type { CurrencyCode } from './types';

export const CURRENCIES: Record<CurrencyCode, { symbolAr: string; symbolEn: string; countryAr: string }> = {
  EGP: { symbolAr: 'ج.م', symbolEn: 'EGP', countryAr: 'مصر (+20)' },
  SAR: { symbolAr: 'ر.س', symbolEn: 'SAR', countryAr: 'السعودية (+966)' },
  AED: { symbolAr: 'د.إ', symbolEn: 'AED', countryAr: 'الإمارات (+971)' },
  KWD: { symbolAr: 'د.ك', symbolEn: 'KWD', countryAr: 'الكويت (+965)' },
  QAR: { symbolAr: 'ر.ق', symbolEn: 'QAR', countryAr: 'قطر (+974)' },
  JOD: { symbolAr: 'د.أ', symbolEn: 'JOD', countryAr: 'الأردن (+962)' },
  USD: { symbolAr: '$', symbolEn: 'USD', countryAr: 'دولي (USD)' },
};

const ARABIC_CHAR_REGEX = /[\u0600-\u06FF]/;
const LATIN_CHAR_REGEX = /[A-Za-z]/;

/**
 * Smart Hybrid Medical Direction Detector:
 * Automatically sets LTR for English clinical terms, diagnoses, lab names & drug names,
 * and RTL for Arabic patient instructions & complaints.
 */
export function detectHybridDirection(text: string, fallback: 'rtl' | 'ltr' = 'ltr'): 'rtl' | 'ltr' {
  const trimmed = text.trim();
  if (!trimmed) return fallback;
  for (let i = 0; i < trimmed.length; i++) {
    const ch = trimmed[i];
    if (ARABIC_CHAR_REGEX.test(ch)) return 'rtl';
    if (LATIN_CHAR_REGEX.test(ch)) return 'ltr';
  }
  return fallback;
}

export function formatCurrency(amount: number, currency: CurrencyCode = 'EGP', lang: 'ar' | 'en' = 'ar'): string {
  const meta = CURRENCIES[currency] ?? CURRENCIES.EGP;
  const formatted = Number(amount || 0).toLocaleString(lang === 'ar' ? 'ar-EG' : 'en-US');
  return lang === 'ar' ? `${formatted} ${meta.symbolAr}` : `${meta.symbolEn} ${formatted}`;
}
