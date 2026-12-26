'use client';

/**
 * مكونات «شفاء» الأساسية.
 * كلها مبنية على التوكنز الدلالية في globals.css (bg-surface, text-ink, border-line ...)
 * فبتشتغل في الوضع الفاتح والغامق من غير أي isDark.
 */

import React from 'react';
import Link from 'next/link';

export function cx(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(' ');
}

/* ------------------------------------------------------------------ */
/* Button                                                              */
/* ------------------------------------------------------------------ */

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'link';
type ButtonSize = 'sm' | 'md' | 'lg';

const buttonBase =
  'inline-flex items-center justify-center gap-2 font-medium whitespace-nowrap transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';

const buttonVariants: Record<ButtonVariant, string> = {
  primary: 'bg-brand text-on-brand hover:bg-brand-hover',
  secondary: 'bg-surface text-ink border border-line-strong hover:bg-subtle',
  ghost: 'text-ink-2 hover:bg-subtle hover:text-ink',
  danger: 'bg-surface text-danger border border-line-strong hover:bg-danger-soft',
  link: 'text-brand-ink underline-offset-4 hover:underline px-0',
};

const buttonSizes: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 text-xs rounded-md',
  md: 'h-10 px-4 text-sm rounded-md',
  lg: 'h-12 px-6 text-base rounded-lg',
};

export function buttonClass(variant: ButtonVariant = 'primary', size: ButtonSize = 'md') {
  return cx(buttonBase, buttonVariants[variant], variant === 'link' ? 'text-sm' : buttonSizes[size]);
}

export function Button({
  variant = 'primary',
  size = 'md',
  className,
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; size?: ButtonSize }) {
  return <button {...rest} className={cx(buttonClass(variant, size), className)} />;
}

export function ButtonLink({
  href,
  variant = 'primary',
  size = 'md',
  className,
  children,
  ...rest
}: React.AnchorHTMLAttributes<HTMLAnchorElement> & {
  href: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
}) {
  return (
    <Link href={href} {...rest} className={cx(buttonClass(variant, size), className)}>
      {children}
    </Link>
  );
}

/* ------------------------------------------------------------------ */
/* Card                                                                */
/* ------------------------------------------------------------------ */

export function Card({
  className,
  padded = true,
  ...rest
}: React.HTMLAttributes<HTMLDivElement> & { padded?: boolean }) {
  return (
    <div
      {...rest}
      className={cx('bg-surface border border-line rounded-lg', padded && 'p-5', className)}
    />
  );
}

export function CardHeader({
  title,
  description,
  action,
  className,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cx('flex items-start justify-between gap-4 mb-4', className)}>
      <div className="space-y-0.5">
        <h2 className="text-base font-semibold text-ink">{title}</h2>
        {description ? <p className="text-xs text-muted">{description}</p> : null}
      </div>
      {action}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Form fields                                                         */
/* ------------------------------------------------------------------ */

export const fieldClass =
  'w-full h-10 px-3 rounded-md border border-line-strong bg-surface text-sm text-ink transition-colors focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/15';

export const textareaClass = cx(fieldClass, 'h-auto min-h-24 py-2.5 leading-relaxed');

export function Label({ className, ...rest }: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return <label {...rest} className={cx('block text-xs font-medium text-ink-2 mb-1.5', className)} />;
}

export function Field({
  label,
  hint,
  error,
  children,
  className,
}: {
  label?: React.ReactNode;
  hint?: React.ReactNode;
  error?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      {label ? <Label>{label}</Label> : null}
      {children}
      {error ? (
        <p className="mt-1 text-xs text-danger">{error}</p>
      ) : hint ? (
        <p className="mt-1 text-xs text-muted">{hint}</p>
      ) : null}
    </div>
  );
}

export function Input({ className, ...rest }: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...rest} className={cx(fieldClass, className)} />;
}

export function Textarea({ className, ...rest }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...rest} className={cx(textareaClass, className)} />;
}

export function Select({ className, ...rest }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...rest} className={cx(fieldClass, 'pe-8', className)} />;
}

/* ------------------------------------------------------------------ */
/* StatusDot — بديل البادجات الملونة                                   */
/* ------------------------------------------------------------------ */

type Tone = 'neutral' | 'brand' | 'ok' | 'warn' | 'danger' | 'info';

const dotTone: Record<Tone, string> = {
  neutral: 'bg-muted',
  brand: 'bg-brand',
  ok: 'bg-ok',
  warn: 'bg-warn',
  danger: 'bg-danger',
  info: 'bg-info',
};

export function StatusDot({
  tone = 'neutral',
  pulse = false,
  children,
  className,
}: {
  tone?: Tone;
  pulse?: boolean;
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <span className={cx('inline-flex items-center gap-2 text-xs text-ink-2', className)}>
      <span className="relative flex w-2 h-2">
        {pulse ? (
          <span className={cx('absolute inset-0 rounded-full opacity-60 animate-ping', dotTone[tone])} />
        ) : null}
        <span className={cx('relative w-2 h-2 rounded-full', dotTone[tone])} />
      </span>
      {children}
    </span>
  );
}

/* تنبيه طبي حقيقي (حساسية، قراءة خطرة) — المكان الوحيد المسموح فيه بالأحمر والكهرماني */
export function Callout({
  tone = 'warn',
  title,
  children,
  className,
}: {
  tone?: 'warn' | 'danger' | 'info' | 'ok';
  title?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
}) {
  const tones = {
    warn: 'bg-warn-soft border-warn/30 text-warn',
    danger: 'bg-danger-soft border-danger/30 text-danger',
    info: 'bg-info-soft border-info/30 text-info',
    ok: 'bg-ok-soft border-ok/30 text-ok',
  } as const;
  return (
    <div className={cx('border-s-2 rounded-md px-3.5 py-2.5', tones[tone], className)}>
      {title ? <div className="text-xs font-semibold mb-0.5">{title}</div> : null}
      {children ? <div className="text-sm text-ink">{children}</div> : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Sidebar navigation                                                  */
/* ------------------------------------------------------------------ */

export function SidebarNav({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <nav
      className={cx(
        'flex flex-col gap-0.5 w-16 lg:w-56 shrink-0 border-e border-line bg-surface py-4 px-2 lg:px-3',
        className,
      )}
    >
      {children}
    </nav>
  );
}

export function SidebarItem({
  icon: Icon,
  label,
  active,
  count,
  onClick,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  active?: boolean;
  count?: number;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-current={active ? 'page' : undefined}
      className={cx(
        'group relative flex items-center gap-3 h-10 px-3 rounded-md text-sm transition-colors cursor-pointer justify-center lg:justify-start',
        active ? 'bg-brand-soft text-brand-ink font-semibold' : 'text-ink-2 hover:bg-subtle hover:text-ink',
      )}
    >
      {active ? <span className="absolute inset-y-2 start-0 w-0.5 rounded-full bg-brand" /> : null}
      <Icon className="w-[18px] h-[18px] shrink-0" />
      <span className="hidden lg:inline flex-1 text-start">{label}</span>
      {count ? (
        <span className="hidden lg:inline text-xs tabular text-muted group-aria-[current=page]:text-brand-ink">
          {count}
        </span>
      ) : null}
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Wordmark — الشعار الكتابي                                          */
/* ------------------------------------------------------------------ */

/** علامة «شفاء»: ورقة نباتية تحتضن موجة نبض حيوي ويتوجها هلال أحمر طبي */
export function LeafMark({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true" fill="none">
      <path
        d="M33.8 10.6C32.1 8.9 30.3 7.3 28.5 6 17.5 14.8 11.8 24 11.8 33c0 8.2 6.4 13.8 16.7 18.4 10.3-4.6 16.7-10.2 16.7-18.4 0-2.4-.5-4.8-1.3-7"
        stroke="currentColor"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M28.5 51.4V59"
        stroke="currentColor"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <path
        d="M12.4 33h6.2l2.3 3.6 4.4-17 5.2 24.2 4.3-16.6L37.5 33h7.1"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M44.57 7.15a8.8 8.8 0 1 0 10.32 10.04 7.2 7.2 0 0 1-10.32-10.04Z"
        fill="var(--crescent, #A8352D)"
      />
    </svg>
  );
}

export function Wordmark({
  size = 'md',
  className,
  tagline,
}: {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  tagline?: React.ReactNode;
}) {
  const text = { sm: 'text-2xl', md: 'text-3xl', lg: 'text-5xl' }[size];
  const mark = { sm: 'w-6 h-6', md: 'w-8 h-8', lg: 'w-11 h-11' }[size];
  return (
    <span className={cx('inline-flex items-center gap-2.5 text-ink', className)}>
      <LeafMark className={cx(mark, 'shrink-0 text-brand-ink')} />
      <span className="flex flex-col leading-none">
        <span className={cx('font-display font-semibold tracking-tight', text)}>شفاء</span>
        {tagline ? <span className="text-xs text-muted mt-1 font-sans">{tagline}</span> : null}
      </span>
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Typography helpers                                                  */
/* ------------------------------------------------------------------ */

export function PageTitle({ className, ...rest }: React.HTMLAttributes<HTMLHeadingElement>) {
  return (
    <h1
      {...rest}
      className={cx('font-display text-3xl md:text-4xl font-semibold text-ink leading-tight', className)}
    />
  );
}

export function SectionLabel({ className, ...rest }: React.HTMLAttributes<HTMLDivElement>) {
  return <div {...rest} className={cx('text-xs font-medium text-muted', className)} />;
}

/** رقم حيوي كبير وواضح (ضغط، سكر ...) */
export function VitalReading({
  label,
  value,
  unit,
  tone = 'neutral',
}: {
  label: string;
  value: React.ReactNode;
  unit?: string;
  tone?: 'neutral' | 'warn' | 'danger';
}) {
  const color = tone === 'danger' ? 'text-danger' : tone === 'warn' ? 'text-warn' : 'text-ink';
  return (
    <div className="space-y-0.5">
      <div className="text-xs text-muted">{label}</div>
      <div className={cx('text-2xl font-semibold tabular leading-none', color)} dir="ltr">
        {value}
        {unit ? <span className="text-xs font-normal text-muted ms-1">{unit}</span> : null}
      </div>
    </div>
  );
}
