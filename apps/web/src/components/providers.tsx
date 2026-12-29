'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { detectHybridDirection } from '@shifa/shared';

/**
 * الوضع الغامق اختياري جوه أدوات العمل بس (شاشة الطبيب ولوحات الإدارة).
 * الصفحات العامة (الرئيسية، الدخول، بوابة المريض) دايماً فاتحة،
 * وشاشة التلفزيون دايماً غامقة (بتحط كلاس dark بنفسها).
 */
const DARK_CAPABLE_PREFIXES = ['/clinic', '/vault', '/ultra-admin', '/sub-admin'];

type Lang = 'ar' | 'en';
type ThemeMode = 'dark' | 'light';

interface AppUiContextValue {
  lang: Lang;
  setLang: (l: Lang) => void;
  theme: ThemeMode;
  toggleTheme: () => void;
  isOnline: boolean;
}

const AppUiContext = createContext<AppUiContextValue>({
  lang: 'ar',
  setLang: () => {},
  theme: 'light',
  toggleTheme: () => {},
  isOnline: true,
});

export function useAppUi() {
  return useContext(AppUiContext);
}

export function AppProviders({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>('ar');
  const [theme, setTheme] = useState<ThemeMode>('light');
  const [isOnline, setIsOnline] = useState(true);
  const pathname = usePathname() || '/';
  const darkCapable = DARK_CAPABLE_PREFIXES.some((p) => pathname.startsWith(p));
  const effectiveTheme: ThemeMode = darkCapable ? theme : 'light';

  useEffect(() => {
    try {
      const savedLang = localStorage.getItem('shifa_lang') as Lang | null;
      const savedTheme = localStorage.getItem('shifa_theme') as ThemeMode | null;
      if (savedLang === 'ar' || savedLang === 'en') setLangState(savedLang);
      if (savedTheme === 'dark' || savedTheme === 'light') setTheme(savedTheme);
    } catch {
      // ignore
    }

    if (typeof navigator !== 'undefined') {
      setIsOnline(navigator.onLine);
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.register('/sw.js').catch(() => {});
      }
    }

    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.lang = lang;
    document.documentElement.classList.toggle('dark', effectiveTheme === 'dark');
  }, [lang, effectiveTheme]);

  const setLang = (next: Lang) => {
    setLangState(next);
    try {
      localStorage.setItem('shifa_lang', next);
    } catch {
      // ignore
    }
  };

  const toggleTheme = () => {
    setTheme((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark';
      try {
        localStorage.setItem('shifa_theme', next);
      } catch {
        // ignore
      }
      return next;
    });
  };

  return (
    <AppUiContext.Provider
      value={{ lang, setLang, theme: effectiveTheme, toggleTheme, isOnline }}
    >
      <div className="min-h-screen bg-bg text-ink">{children}</div>
    </AppUiContext.Provider>
  );
}

/**
 * Smart Hybrid Clinical Input:
 * Automatically flips text direction to LTR for English drugs/diagnoses
 * and RTL for Arabic patient instructions.
 */
export function HybridInput(
  props: React.InputHTMLAttributes<HTMLInputElement> & { defaultDir?: 'ltr' | 'rtl' },
) {
  const { defaultDir = 'ltr', value, className = '', ...rest } = props;
  const dir = detectHybridDirection(String(value ?? ''), defaultDir);
  return <input {...rest} value={value} dir={dir} className={className} />;
}

export function HybridTextarea(
  props: React.TextareaHTMLAttributes<HTMLTextAreaElement> & { defaultDir?: 'ltr' | 'rtl' },
) {
  const { defaultDir = 'ltr', value, className = '', ...rest } = props;
  const dir = detectHybridDirection(String(value ?? ''), defaultDir);
  return <textarea {...rest} value={value} dir={dir} className={className} />;
}
