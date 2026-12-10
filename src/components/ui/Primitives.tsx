import React, { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';
import { cn } from '@/utils/cn';

export function Card({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'rounded-[14px] border border-border-subtle bg-surface p-4 sm:p-6',
        className
      )}
    >
      {children}
    </div>
  );
}

export function SectionHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <h2 className="font-display text-xl font-semibold tracking-[-0.01em] text-ink">
          {title}
        </h2>
        {subtitle && <p className="mt-0.5 text-sm text-muted">{subtitle}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'dangerSolid';

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: 'sm' | 'md';
}) {
  const variants: Record<ButtonVariant, string> = {
    primary: 'bg-accent text-on-accent hover:bg-accent-hover',
    secondary: 'bg-subtle text-ink hover:bg-sunken',
    outline: 'border border-border-control bg-surface text-ink hover:bg-subtle',
    ghost: 'bg-transparent text-ink-secondary hover:bg-subtle hover:text-ink',
    danger: 'border border-danger/25 bg-danger-bg text-danger hover:opacity-90',
    dangerSolid: 'bg-danger text-white hover:opacity-90',
  };
  const sizes = {
    sm: 'min-h-[36px] px-3 py-1.5 text-[13px]',
    md: 'min-h-[44px] sm:min-h-[40px] px-4 py-2 text-sm',
  };

  return (
    <button
      {...props}
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-[10px] font-medium transition-[background-color,border-color,color,transform] duration-120 ease-out enabled:active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50',
        variants[variant],
        sizes[size],
        className
      )}
    >
      {children}
    </button>
  );
}

export type BadgeTone =
  | 'neutral'
  | 'accent'
  | 'clay'
  | 'success'
  | 'warning'
  | 'danger'
  | 'info';

export function Badge({
  children,
  tone = 'neutral',
  className,
}: {
  children: React.ReactNode;
  tone?: BadgeTone;
  className?: string;
}) {
  const tones: Record<BadgeTone, string> = {
    neutral: 'bg-neutral-status-bg text-neutral-status',
    accent: 'bg-accent-subtle text-accent-text',
    clay: 'bg-clay-subtle text-clay',
    success: 'bg-success-bg text-success',
    warning: 'bg-warning-bg text-warning',
    danger: 'bg-danger-bg text-danger',
    info: 'bg-info-bg text-info',
  };
  return (
    <span
      className={cn(
        'inline-flex min-h-[24px] items-center gap-1 rounded-[6px] px-2 py-0.5 text-xs font-medium leading-tight',
        tones[tone],
        className
      )}
    >
      {children}
    </span>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-[14px] border border-dashed border-border-default bg-surface px-6 py-10 text-center">
      {icon && (
        <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-[10px] bg-subtle text-muted">
          {icon}
        </div>
      )}
      <h3 className="font-display text-[17px] font-semibold tracking-[-0.01em] text-ink">
        {title}
      </h3>
      <p className="mt-1 max-w-sm text-sm text-muted">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Modal({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const titleId = useId();
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      previousFocusRef.current = document.activeElement as HTMLElement | null;
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
      previousFocusRef.current?.focus?.();
    }
  }, [open]);

  if (!open) return null;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) {
          onClose();
        }
      }}
      className="fixed inset-0 z-50 m-auto max-h-[90dvh] w-full max-w-[36rem] overscroll-contain rounded-t-[20px] border border-border-default bg-raised p-0 text-ink shadow-lg sm:rounded-[20px] max-sm:mb-0 max-sm:mt-auto"
    >
      <div className="flex max-h-[90dvh] flex-col">
        <div className="flex items-center justify-between border-b border-border-subtle px-5 py-4 sm:px-6">
          <h3 id={titleId} className="font-display text-[17px] font-semibold text-ink">
            {title}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label={`Close ${title}`}
            className="inline-flex h-10 w-10 items-center justify-center rounded-[10px] text-muted transition-colors duration-120 hover:bg-subtle hover:text-ink"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="overflow-y-auto px-5 py-4 sm:px-6 sm:py-5">{children}</div>
      </div>
    </dialog>
  );
}

export function InputField({
  label,
  error,
  className,
  id: providedId,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { label: string; error?: string }) {
  const autoId = useId();
  const inputId = providedId ?? autoId;
  const errId = `${inputId}-err`;

  return (
    <div className="space-y-2">
      <label htmlFor={inputId} className="block text-[13px] font-medium text-ink-secondary">
        {label}
      </label>
      <input
        id={inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errId : undefined}
        {...props}
        className={cn(
          'min-h-[44px] w-full rounded-[10px] border border-border-control bg-sunken px-3 py-2 text-base text-ink placeholder:text-muted sm:text-sm',
          error && 'border-danger',
          className
        )}
      />
      {error && (
        <p id={errId} className="text-xs text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

export function SelectField({
  label,
  children,
  className,
  id: providedId,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement> & { label: string }) {
  const autoId = useId();
  const selectId = providedId ?? autoId;

  return (
    <div className="space-y-2">
      <label htmlFor={selectId} className="block text-[13px] font-medium text-ink-secondary">
        {label}
      </label>
      <select
        id={selectId}
        {...props}
        className={cn(
          'min-h-[44px] w-full rounded-[10px] border border-border-control bg-sunken px-3 py-2 text-base text-ink sm:text-sm',
          className
        )}
      >
        {children}
      </select>
    </div>
  );
}

export function ToggleSwitch({
  checked,
  onChange,
  label,
  description,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  description?: string;
}) {
  const labelId = useId();
  const descId = useId();

  return (
    <div className="flex min-h-[48px] items-center justify-between gap-4 py-2.5">
      <div className="min-w-0">
        <div id={labelId} className="text-sm font-medium text-ink">
          {label}
        </div>
        {description && (
          <div id={descId} className="mt-0.5 text-[13px] text-muted">
            {description}
          </div>
        )}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={labelId}
        aria-describedby={description ? descId : undefined}
        onClick={() => onChange(!checked)}
        className={cn(
          'relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full border p-0.5 transition-colors duration-120 ease-out',
          checked ? 'border-accent bg-accent' : 'border-border-control bg-sunken'
        )}
      >
        <span
          className={cn(
            'pointer-events-none inline-block h-5 w-5 rounded-full transition-transform duration-120 ease-out',
            checked
              ? 'translate-x-5 bg-on-accent'
              : 'translate-x-0 bg-ink-secondary'
          )}
        />
      </button>
    </div>
  );
}

/* Warm editorial subject identity markers (3px accent bars; never imply status) */
export const SUBJECT_ACCENT_HEX = [
  '#52623B', // olive
  '#345B70', // slate blue
  '#8A4F37', // clay
  '#6B5368', // muted plum
  '#8C6D2E', // warm ochre
  '#3E6B5C', // pine
];
