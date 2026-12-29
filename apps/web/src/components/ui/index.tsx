'use client';

/* مكونات شفاء المشتركة المبنية على التوكنز الدلالية في globals.css لدعم الوضعين الفاتح والداكن ولوحة المفاتيح. */

import React, { useEffect, useId, useRef } from 'react';
import Link from 'next/link';

export function cx(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(' ');
}

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'link';
type ButtonSize = 'sm' | 'md' | 'lg';

const buttonBase =
  'inline-flex items-center justify-center gap-2 py-2 font-medium text-center leading-snug transition-colors active:translate-y-px disabled:opacity-55 disabled:pointer-events-none';

const buttonVariants: Record<ButtonVariant, string> = {
  primary: 'bg-brand text-on-brand border border-transparent hover:bg-brand-hover active:bg-brand-hover',
  secondary: 'bg-surface text-ink border border-line-strong hover:bg-subtle active:bg-sunken',
  ghost: 'text-ink-2 border border-transparent hover:bg-subtle hover:text-ink active:bg-sunken',
  danger: 'bg-danger-soft text-danger border border-danger hover:bg-danger hover:text-on-brand',
  link: 'text-brand-ink underline-offset-4 hover:underline px-1 min-h-11',
};

const buttonSizes: Record<ButtonSize, string> = {
  sm: 'min-h-11 px-3.5 text-xs rounded-md',
  md: 'min-h-11 px-4 text-sm rounded-md',
  lg: 'min-h-12 px-6 text-base rounded-md',
};

export function buttonClass(variant: ButtonVariant = 'primary', size: ButtonSize = 'md') {
  return cx(buttonBase, buttonVariants[variant], variant === 'link' ? 'text-sm' : buttonSizes[size]);
}

export function Button({
  variant = 'primary',
  size = 'md',
  type = 'button',
  className,
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; size?: ButtonSize }) {
  return <button type={type} {...rest} className={cx(buttonClass(variant, size), className)} />;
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

export const fieldClass =
  'w-full min-h-11 px-3 rounded-md border border-line-strong bg-surface text-base md:text-sm text-ink transition-colors focus:border-brand';

export const textareaClass = cx(fieldClass, 'h-auto min-h-24 py-2.5 leading-relaxed');

export function Label({ className, ...rest }: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return <label {...rest} className={cx('block text-xs font-medium text-ink-2 mb-1.5', className)} />;
}

export function Field({
  label,
  htmlFor,
  hint,
  error,
  children,
  className,
}: {
  label?: React.ReactNode;
  htmlFor?: string;
  hint?: React.ReactNode;
  error?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  const autoId = useId();
  const controlId = htmlFor || autoId;
  const noteId = error || hint ? `${controlId}-note` : undefined;

  let control = children;
  if (React.isValidElement(children) && typeof children.type !== 'symbol') {
    const childProps = children.props as Record<string, unknown>;
    if (!childProps.id && (children.type === Input || children.type === Select || children.type === Textarea || typeof children.type === 'string')) {
      control = React.cloneElement(children as React.ReactElement<Record<string, unknown>>, {
        id: controlId,
        'aria-describedby': noteId,
        'aria-invalid': error ? true : undefined,
      });
    }
  }

  return (
    <div className={className}>
      {label ? <Label htmlFor={controlId}>{label}</Label> : null}
      {control}
      {error ? (
        <p id={noteId} role="alert" className="mt-1 text-xs font-medium text-danger">
          {error}
        </p>
      ) : hint ? (
        <p id={noteId} className="mt-1 text-xs text-muted">
          {hint}
        </p>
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

type Tone = 'neutral' | 'brand' | 'ok' | 'warn' | 'danger' | 'info';

const dotTone: Record<Tone, string> = {
  neutral: 'bg-muted border-line-strong',
  brand: 'bg-brand border-brand-ink',
  ok: 'bg-ok border-ok',
  warn: 'bg-warn border-warn',
  danger: 'bg-danger border-danger',
  info: 'bg-info border-info',
};

export function StatusDot({
  tone = 'neutral',
  emphasized = false,
  children,
  className,
}: {
  tone?: Tone;
  emphasized?: boolean;
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <span className={cx('inline-flex items-center gap-2 text-xs text-ink-2', className)}>
      <span
        aria-hidden="true"
        className={cx(
          'inline-block w-2.5 h-2.5 rounded-full border shrink-0',
          dotTone[tone],
          emphasized && 'ring-2 ring-offset-1 ring-offset-surface ring-warn',
        )}
      />
      {children}
    </span>
  );
}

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
    warn: 'bg-warn-soft border-warn text-warn',
    danger: 'bg-danger-soft border-danger text-danger',
    info: 'bg-info-soft border-info text-info',
    ok: 'bg-ok-soft border-ok text-ok',
  } as const;
  return (
    <div
      role={tone === 'danger' || tone === 'warn' ? 'alert' : 'status'}
      className={cx('border border-s-4 rounded-md px-3.5 py-2.5', tones[tone], className)}
    >
      {title ? <div className="text-xs font-semibold mb-0.5">{title}</div> : null}
      {children ? <div className="text-sm text-ink">{children}</div> : null}
    </div>
  );
}

export function SidebarNav({
  label = 'التنقل الرئيسي',
  children,
  className,
}: {
  label?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <nav
      aria-label={label}
      className={cx(
        'hidden md:flex flex-col gap-1 w-56 shrink-0 border-e border-line bg-surface py-4 px-3',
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
  icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
  label: string;
  active?: boolean;
  count?: number | string;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      className={cx(
        'group relative flex items-center gap-3 min-h-11 px-3 rounded-md text-sm transition-colors justify-start text-start',
        active
          ? 'bg-brand-soft text-brand-ink font-semibold border border-brand/30'
          : 'text-ink-2 border border-transparent hover:bg-subtle hover:text-ink',
      )}
    >
      {active ? <span aria-hidden="true" className="absolute inset-y-2 start-0 w-1 rounded-e bg-brand" /> : null}
      <Icon aria-hidden={true} className="w-[18px] h-[18px] shrink-0" />
      <span className="flex-1 truncate">{label}</span>
      {count !== undefined && count !== 0 ? (
        <span className="text-xs tabular font-semibold px-1.5 py-0.5 rounded bg-sunken text-ink-2 group-aria-[current=page]:bg-surface group-aria-[current=page]:text-brand-ink">
          {count}
        </span>
      ) : null}
    </button>
  );
}

/* نافذة حوارية بحصر تركيز كامل وإغلاق بمفتاح Escape وإعادة التركيز للعنصر المشغل. */
export function DialogModal({
  open,
  title,
  description,
  onClose,
  children,
  maxWidthClass = 'max-w-md',
}: {
  open: boolean;
  title: string;
  description?: string;
  onClose: () => void;
  children: React.ReactNode;
  maxWidthClass?: string;
}) {
  const titleId = useId();
  const descId = useId();
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const previousActive = document.activeElement as HTMLElement | null;

    const focusFirst = () => {
      const root = panelRef.current;
      if (!root) return;
      const focusables = root.querySelectorAll<HTMLElement>(
        'input:not([disabled]), select:not([disabled]), textarea:not([disabled]), button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])',
      );
      if (focusables.length > 0) {
        focusables[0].focus();
      } else {
        root.focus();
      }
    };
    const raf = requestAnimationFrame(focusFirst);

    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        ev.preventDefault();
        onClose();
        return;
      }
      if (ev.key === 'Tab' && panelRef.current) {
        const focusables = Array.from(
          panelRef.current.querySelectorAll<HTMLElement>(
            'input:not([disabled]), select:not([disabled]), textarea:not([disabled]), button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])',
          ),
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (ev.shiftKey && document.activeElement === first) {
          ev.preventDefault();
          last.focus();
        } else if (!ev.shiftKey && document.activeElement === last) {
          ev.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('keydown', onKeyDown);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener('keydown', onKeyDown);
      previousActive?.focus?.();
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 overflow-y-auto no-print"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descId : undefined}
        tabIndex={-1}
        className={cx('w-full bg-surface border border-line-strong rounded-lg p-6 shadow-xl space-y-4', maxWidthClass)}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <h2 id={titleId} className="text-lg font-semibold text-ink">
              {title}
            </h2>
            {description ? (
              <p id={descId} className="text-xs text-ink-2 leading-relaxed">
                {description}
              </p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق النافذة"
            className="min-w-11 min-h-11 rounded-md border border-line-strong bg-surface hover:bg-subtle text-ink flex items-center justify-center text-sm font-semibold"
          >
            إغلاق
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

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
      <path d="M28.5 51.4V59" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
      <path
        d="M12.4 33h6.2l2.3 3.6 4.4-17 5.2 24.2 4.3-16.6L37.5 33h7.1"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M44.57 7.15a8.8 8.8 0 1 0 10.32 10.04 7.2 7.2 0 0 1-10.32-10.04Z"
        fill="var(--crescent, #9E2F28)"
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
