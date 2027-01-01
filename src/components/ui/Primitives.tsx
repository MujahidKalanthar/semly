import React, { useEffect, useId, useRef } from 'react';
import { ChevronRight, X } from 'lucide-react';
import { cn } from '@/utils/cn';

/* ============================================================================
   Core Surface & Layout Primitives (Material Design 3 Android System)
   ============================================================================ */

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
        'shadow-semly-card rounded-[22px] border border-border-subtle/80 bg-surface p-4 sm:rounded-[24px] sm:p-5',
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
  count,
  action,
}: {
  title: string;
  subtitle?: string;
  count?: number;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2.5">
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <h2 className="font-display text-[1.15rem] font-semibold tracking-[-0.015em] text-ink sm:text-xl">
            {title}
          </h2>
          {typeof count === 'number' && (
            <span className="font-mono-data inline-flex h-6 min-w-[24px] items-center justify-center rounded-full bg-accent-subtle px-2 text-xs font-semibold text-accent-text tabular-nums-data">
              {count}
            </span>
          )}
        </div>
        {subtitle && <p className="mt-0.5 text-[13px] text-muted">{subtitle}</p>}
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
    primary: 'bg-accent text-on-accent shadow-xs hover:bg-accent-hover',
    secondary: 'bg-accent-subtle text-accent-text hover:opacity-90',
    outline: 'border border-border-default bg-surface text-ink hover:bg-subtle',
    ghost: 'bg-transparent text-ink-secondary hover:bg-subtle hover:text-ink',
    danger: 'border border-danger/25 bg-danger-bg text-danger hover:opacity-90',
    dangerSolid: 'bg-danger text-white hover:opacity-90',
  };
  const sizes = {
    sm: 'min-h-[38px] px-3.5 py-1.5 text-[13px]',
    md: 'min-h-[46px] sm:min-h-[42px] px-5 py-2.5 text-sm',
  };

  return (
    <button
      {...props}
      className={cn(
        'inline-flex cursor-pointer items-center justify-center gap-2 rounded-full font-semibold tracking-[-0.005em] transition-[background-color,border-color,color,transform,opacity] duration-150 ease-out enabled:active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50',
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
        'inline-flex min-h-[24px] items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold leading-tight',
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
    <div className="shadow-semly-card flex flex-col items-center justify-center rounded-[24px] border border-dashed border-border-default bg-surface/80 px-6 py-10 text-center">
      {icon && (
        <div className="mb-3.5 flex h-12 w-12 items-center justify-center rounded-[16px] bg-accent-subtle text-accent-text">
          {icon}
        </div>
      )}
      <h3 className="font-display text-[17px] font-semibold tracking-[-0.01em] text-ink">
        {title}
      </h3>
      <p className="mt-1.5 max-w-xs text-[13px] leading-relaxed text-muted">{description}</p>
      {action && <div className="mt-5">{action}</div>}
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
      className="animate-semly-sheet sm:animate-semly-dialog shadow-semly-sheet sm:shadow-semly-dialog fixed inset-0 z-50 m-auto max-h-[92dvh] w-full max-w-[36rem] overscroll-contain rounded-t-[28px] border border-border-subtle bg-raised p-0 text-ink sm:rounded-[28px] max-sm:mb-0 max-sm:mt-auto"
    >
      <div className="flex max-h-[92dvh] flex-col">
        {/* Android bottom-sheet grab handle */}
        <div className="flex justify-center pt-2.5 sm:hidden" aria-hidden="true">
          <span className="h-1 w-10 rounded-full bg-border-default" />
        </div>
        <div className="flex items-center justify-between border-b border-border-subtle px-5 py-3.5 sm:px-6 sm:py-4">
          <h3 id={titleId} className="font-display text-[18px] font-semibold text-ink">
            {title}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label={`Close ${title}`}
            className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full text-muted transition-colors duration-120 hover:bg-subtle hover:text-ink"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="overflow-y-auto px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-4 sm:px-6 sm:py-5">
          {children}
        </div>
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
    <div className="space-y-1.5">
      <label htmlFor={inputId} className="block px-0.5 text-[13px] font-medium text-ink-secondary">
        {label}
      </label>
      <input
        id={inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errId : undefined}
        {...props}
        className={cn(
          'min-h-[48px] w-full rounded-[16px] border border-border-default bg-sunken/80 px-4 py-2.5 text-base text-ink placeholder:text-muted transition-[border-color,background-color] duration-150 focus:border-accent focus:bg-surface sm:min-h-[44px] sm:text-sm',
          error && 'border-danger',
          className
        )}
      />
      {error && (
        <p id={errId} className="px-0.5 text-xs text-danger">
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
    <div className="space-y-1.5">
      <label htmlFor={selectId} className="block px-0.5 text-[13px] font-medium text-ink-secondary">
        {label}
      </label>
      <select
        id={selectId}
        {...props}
        className={cn(
          'min-h-[48px] w-full rounded-[16px] border border-border-default bg-sunken/80 px-4 py-2.5 text-base text-ink transition-[border-color,background-color] duration-150 focus:border-accent focus:bg-surface sm:min-h-[44px] sm:text-sm',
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
    <div className="flex min-h-[52px] items-center justify-between gap-4 py-2.5">
      <div className="min-w-0">
        <div id={labelId} className="text-[14px] font-medium text-ink">
          {label}
        </div>
        {description && (
          <div id={descId} className="mt-0.5 text-[12px] leading-snug text-muted">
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
          'relative inline-flex h-8 w-[52px] shrink-0 cursor-pointer items-center rounded-full border p-0.5 transition-colors duration-150 ease-out',
          checked ? 'border-accent bg-accent' : 'border-border-control bg-subtle'
        )}
      >
        <span
          className={cn(
            'pointer-events-none inline-block h-6 w-6 rounded-full shadow-xs transition-transform duration-150 ease-out',
            checked
              ? 'translate-x-5 bg-on-accent'
              : 'translate-x-0.5 bg-ink-secondary/80'
          )}
        />
      </button>
    </div>
  );
}

/* ============================================================================
   Data Visualizations & Reference-Inspired Components
   ============================================================================ */

/** Circular progress ring inspired by To-Do List Task Groups & Hero Card */
export function CircularProgressRing({
  percent,
  size = 56,
  strokeWidth = 5.5,
  color = 'var(--color-accent-solid)',
  trackColor = 'var(--color-border-subtle)',
  label,
  labelClassName,
}: {
  percent: number;
  size?: number;
  strokeWidth?: number;
  color?: string;
  trackColor?: string;
  label?: React.ReactNode;
  labelClassName?: string;
}) {
  const clamped = Math.max(0, Math.min(100, Number.isFinite(percent) ? percent : 0));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div
      className="relative inline-flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="-rotate-90"
        aria-hidden="true"
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={trackColor}
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 0.55s cubic-bezier(0.2, 0.8, 0.2, 1)' }}
        />
      </svg>
      <span
        className={cn(
          'font-mono-data absolute text-[11px] font-semibold text-ink tabular-nums-data',
          labelClassName
        )}
      >
        {label ?? `${Math.round(clamped)}%`}
      </span>
    </div>
  );
}

/** Sleek horizontal progress bar inspired by Trackizer & To-Do List cards */
export function ProgressBar({
  percent,
  color = 'var(--color-accent-solid)',
  trackColor = 'var(--color-subtle)',
  height = 5,
  className,
}: {
  percent: number;
  color?: string;
  trackColor?: string;
  height?: number;
  className?: string;
}) {
  const clamped = Math.max(0, Math.min(100, Number.isFinite(percent) ? percent : 0));
  return (
    <div
      className={cn('w-full overflow-hidden rounded-full', className)}
      style={{ backgroundColor: trackColor, height }}
    >
      <div
        className="h-full rounded-full"
        style={{
          width: `${clamped}%`,
          backgroundColor: color,
          transition: 'width 0.5s cubic-bezier(0.2, 0.8, 0.2, 1)',
        }}
      />
    </div>
  );
}

/** Semi-circular segmented arc gauge inspired by Trackizer Spending & Budgets */
export function AttendanceArcGauge({
  percent,
  target,
  safeCount,
  atRiskCount,
  criticalCount,
  totalTracked,
}: {
  percent: number | null;
  target: number;
  safeCount: number;
  atRiskCount: number;
  criticalCount: number;
  totalTracked: number;
}) {
  const size = 220;
  const stroke = 14;
  const radius = (size - stroke) / 2;
  const arcLen = Math.PI * radius; // Semi-circle
  const displayPct = percent !== null ? Math.max(0, Math.min(100, percent)) : 0;
  const progressOffset = arcLen - (displayPct / 100) * arcLen;

  const activeColor =
    percent === null
      ? 'var(--color-border-default)'
      : percent >= target
        ? 'var(--color-success-text)'
        : percent >= target - 10
          ? 'var(--color-warning-text)'
          : 'var(--color-danger-text)';

  return (
    <div className="flex flex-col items-center">
      <div className="relative" style={{ width: size, height: size / 2 + 22 }}>
        <svg
          width={size}
          height={size / 2 + stroke}
          viewBox={`0 0 ${size} ${size / 2 + stroke}`}
          className="overflow-visible"
          aria-hidden="true"
        >
          {/* Base track */}
          <path
            d={`M ${stroke / 2} ${size / 2} A ${radius} ${radius} 0 0 1 ${size - stroke / 2} ${size / 2}`}
            fill="none"
            stroke="var(--color-border-subtle)"
            strokeWidth={stroke}
            strokeLinecap="round"
          />
          {/* Progress arc */}
          {percent !== null && (
            <path
              d={`M ${stroke / 2} ${size / 2} A ${radius} ${radius} 0 0 1 ${size - stroke / 2} ${size / 2}`}
              fill="none"
              stroke={activeColor}
              strokeWidth={stroke}
              strokeLinecap="round"
              strokeDasharray={arcLen}
              strokeDashoffset={progressOffset}
              style={{ transition: 'stroke-dashoffset 0.7s cubic-bezier(0.2, 0.8, 0.2, 1)' }}
            />
          )}
        </svg>

        <div className="absolute inset-x-0 bottom-0 flex flex-col items-center text-center">
          <div className="font-display text-[2.1rem] font-bold leading-none tracking-[-0.03em] text-ink tabular-nums-data">
            {percent !== null ? `${percent.toFixed(1)}%` : '—'}
          </div>
          <div className="mt-1.5 text-xs font-medium text-muted">
            of {target}% target
          </div>
        </div>
      </div>

      {totalTracked > 0 && (
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          <Badge tone="success">{safeCount} Safe</Badge>
          {atRiskCount > 0 && <Badge tone="warning">{atRiskCount} At risk</Badge>}
          {criticalCount > 0 && <Badge tone="danger">{criticalCount} Critical</Badge>}
        </div>
      )}
    </div>
  );
}

/** Pill-container segmented control for sub-tabs (Android M3) */
export function SegmentedTabs<T extends string>({
  items,
  value,
  onChange,
  ariaLabel,
  className,
}: {
  items: ReadonlyArray<readonly [T, string]>;
  value: T;
  onChange: (next: T) => void;
  ariaLabel: string;
  className?: string;
}) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className={cn(
        'no-scrollbar inline-flex max-w-full gap-1 overflow-x-auto rounded-full border border-border-subtle bg-subtle/90 p-1',
        className
      )}
    >
      {items.map(([id, label]) => {
        const active = value === id;
        return (
          <button
            key={id}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(id)}
            className={cn(
              'min-h-[38px] shrink-0 cursor-pointer rounded-full px-4 py-1.5 text-[13px] font-semibold transition-[background-color,color,box-shadow] duration-150 ease-out',
              active
                ? 'bg-surface text-accent-text shadow-xs'
                : 'text-ink-secondary hover:text-ink'
            )}
          >
            {label}
          </button>
        );
      })}
    </div>
  );
}

/** Trackizer-inspired grouped settings card */
export function SettingsGroup({
  title,
  children,
  className,
}: {
  title?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cn('space-y-2.5', className)}>
      {title && (
        <h2 className="px-1.5 text-xs font-semibold uppercase tracking-[0.06em] text-muted">
          {title}
        </h2>
      )}
      <div className="shadow-semly-card divide-y divide-border-subtle overflow-hidden rounded-[22px] border border-border-subtle/80 bg-surface">
        {children}
      </div>
    </section>
  );
}

/** Single row inside SettingsGroup with icon badge, label, value, and optional chevron */
export function SettingsRow({
  icon,
  label,
  value,
  onClick,
  showChevron = false,
}: {
  icon: React.ReactNode;
  label: string;
  value?: React.ReactNode;
  onClick?: () => void;
  showChevron?: boolean;
}) {
  const content = (
    <>
      <div className="flex min-w-0 items-center gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] bg-accent-subtle/80 text-accent-text">
          {icon}
        </span>
        <span className="truncate text-[14px] font-medium text-ink">{label}</span>
      </div>
      <div className="flex shrink-0 items-center gap-1.5 text-[13px] text-muted">
        {value}
        {showChevron && <ChevronRight className="h-4 w-4 text-muted/70" />}
      </div>
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="flex min-h-[56px] w-full cursor-pointer items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors duration-120 hover:bg-subtle/60"
      >
        {content}
      </button>
    );
  }
  return (
    <div className="flex min-h-[56px] w-full items-center justify-between gap-3 px-4 py-2.5">
      {content}
    </div>
  );
}

/* Non-green editorial subject identity markers harmonizing with SEMLY brand */
export const SUBJECT_ACCENT_HEX = [
  '#C9522D', // burnt coral
  '#365678', // slate blue
  '#A66E1E', // warm amber
  '#7A4E6D', // muted plum
  '#1F7A70', // deep teal
  '#5C6678', // cool graphite
];
