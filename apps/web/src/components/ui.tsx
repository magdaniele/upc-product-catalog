import Link from 'next/link';
import type { ButtonHTMLAttributes, ComponentProps, ReactNode, Ref } from 'react';
import type { ApiError } from '@/lib/api';
import {
  AlertCircleIcon,
  AlertTriangleIcon,
  CheckCircleIcon,
  ChevronRightIcon,
  InfoIcon,
  RefreshIcon,
} from './icons';

export function cx(...classes: (string | false | null | undefined)[]): string {
  return classes.filter(Boolean).join(' ');
}

type Variant = 'primary' | 'secondary' | 'danger' | 'ghost';
type Size = 'sm' | 'md';

const BUTTON_BASE =
  'inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed';
const BUTTON_VARIANTS: Record<Variant, string> = {
  primary:
    'bg-accent text-accent-fg hover:bg-accent-hover focus-visible:outline-accent disabled:opacity-50 disabled:hover:bg-accent',
  secondary:
    'bg-raised text-fg ring-1 ring-inset ring-line-strong hover:bg-overlay hover:text-fg-strong hover:ring-control focus-visible:outline-accent disabled:text-fg-faint disabled:hover:bg-raised disabled:hover:ring-line-strong',
  danger:
    'bg-danger-solid text-white hover:bg-danger-solid-hover focus-visible:outline-danger disabled:opacity-50 disabled:hover:bg-danger-solid',
  ghost: 'text-fg-muted hover:bg-raised hover:text-fg-strong focus-visible:outline-accent',
};
const BUTTON_SIZES: Record<Size, string> = {
  sm: 'h-8 px-3 text-sm',
  md: 'h-9 px-3.5 text-sm',
};

function buttonClass(variant: Variant = 'primary', size: Size = 'md', className?: string): string {
  return cx(BUTTON_BASE, BUTTON_VARIANTS[variant], BUTTON_SIZES[size], className);
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  icon?: ReactNode;
}

export function Button({
  variant,
  size,
  loading = false,
  icon,
  className,
  children,
  disabled,
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={buttonClass(variant, size, className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading ? <Spinner /> : icon}
      {children}
    </button>
  );
}

interface ButtonLinkProps extends ComponentProps<typeof Link> {
  variant?: Variant;
  size?: Size;
  icon?: ReactNode;
}

export function ButtonLink({ variant, size, icon, className, children, ...props }: ButtonLinkProps) {
  return (
    <Link className={buttonClass(variant, size, className)} {...props}>
      {icon}
      {children}
    </Link>
  );
}

const ICON_ACTION_BASE =
  'inline-flex size-9 items-center justify-center rounded-lg text-fg-subtle transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent lg:size-8';
const ICON_ACTION_TONES = {
  neutral: 'hover:bg-overlay hover:text-fg-strong',
  danger: 'hover:bg-danger-soft hover:text-danger',
};

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  tone?: keyof typeof ICON_ACTION_TONES;
}

export function IconButton({ label, tone = 'neutral', className, children, ...props }: IconButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cx(ICON_ACTION_BASE, ICON_ACTION_TONES[tone], className)}
      {...props}
    >
      {children}
    </button>
  );
}

export function IconLink({ label, className, children, ...props }: ComponentProps<typeof Link> & { label: string }) {
  return (
    <Link
      aria-label={label}
      title={label}
      className={cx(ICON_ACTION_BASE, ICON_ACTION_TONES.neutral, className)}
      {...props}
    >
      {children}
    </Link>
  );
}

export function Spinner({ className = 'size-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={cx('animate-spin', className)}>
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cx('animate-pulse rounded-md bg-line', className)} />;
}

const BADGE_TONES = {
  neutral: 'bg-overlay text-fg-muted ring-line-strong',
  accent: 'bg-accent-soft text-accent ring-accent-line',
};

export function Badge({
  tone = 'neutral',
  className,
  children,
}: {
  tone?: keyof typeof BADGE_TONES;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={cx(
        'inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ring-1 ring-inset',
        BADGE_TONES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

type AlertTone = 'error' | 'warning' | 'info' | 'success';

const ALERT_STYLES: Record<AlertTone, { box: string; icon: string; Icon: typeof InfoIcon }> = {
  error: { box: 'border-danger/30 bg-danger-soft', icon: 'text-danger', Icon: AlertCircleIcon },
  warning: { box: 'border-warning/30 bg-warning-soft', icon: 'text-warning', Icon: AlertTriangleIcon },
  info: { box: 'border-line bg-surface', icon: 'text-accent', Icon: InfoIcon },
  success: { box: 'border-success/30 bg-success-soft', icon: 'text-success', Icon: CheckCircleIcon },
};

interface AlertProps {
  tone?: AlertTone;
  title?: ReactNode;
  children?: ReactNode;
  /** Mensaje técnico completo de los 500 (HU-02 #10), plegado para no saturar la vista. */
  detail?: string;
  actions?: ReactNode;
  className?: string;
  ref?: Ref<HTMLDivElement>;
  tabIndex?: number;
}

export function Alert({ tone = 'info', title, children, detail, actions, className, ref, tabIndex }: AlertProps) {
  const { box, icon, Icon } = ALERT_STYLES[tone];
  return (
    <div
      ref={ref}
      tabIndex={tabIndex}
      role={tone === 'error' ? 'alert' : 'status'}
      className={cx('flex gap-3 rounded-xl border p-4 text-sm text-fg-muted outline-none', box, className)}
    >
      <Icon className={cx('mt-0.5 size-5 shrink-0', icon)} />
      <div className="min-w-0 flex-1 space-y-1">
        {title && <p className="font-semibold text-fg-strong">{title}</p>}
        {children && <div className="leading-relaxed">{children}</div>}
        {detail && (
          <details className="pt-1">
            <summary className="cursor-pointer select-none text-xs font-medium underline-offset-2 hover:underline">
              Detalle técnico para soporte
            </summary>
            <pre className="mt-2 max-h-64 overflow-auto rounded-lg bg-canvas p-3 font-mono text-xs leading-relaxed whitespace-pre-wrap break-words text-fg-muted ring-1 ring-line ring-inset">
              {detail}
            </pre>
          </details>
        )}
        {actions && <div className="flex flex-wrap gap-2 pt-2">{actions}</div>}
      </div>
    </div>
  );
}

export function errorTitle(error: ApiError): string {
  switch (error.status) {
    case 0:
      return 'No se pudo completar la solicitud';
    case 400:
      return 'Revisa los datos enviados';
    case 401:
      return 'Sesión no válida';
    case 403:
      return 'Sin permisos para esta acción';
    case 404:
      return 'No encontrado';
    case 409:
      return 'Conflicto con los datos existentes';
    default:
      return error.status >= 500 ? 'Error inesperado de la API' : 'No se pudo completar la solicitud';
  }
}

export function ErrorPanel({ error, onRetry, title }: { error: ApiError; onRetry?: () => void; title?: string }) {
  return (
    <Alert
      tone="error"
      title={title ?? errorTitle(error)}
      detail={error.detail}
      actions={
        onRetry && (
          <Button variant="secondary" size="sm" icon={<RefreshIcon />} onClick={onRetry}>
            Reintentar
          </Button>
        )
      }
    >
      {error.messages.join(' ')}
      {error.status > 0 && <span className="ml-1 text-fg-subtle">(HTTP {error.status})</span>}
    </Alert>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center px-6 py-14 text-center">
      <span className="flex size-12 items-center justify-center rounded-full bg-raised text-fg-subtle ring-1 ring-line">
        {icon}
      </span>
      <h3 className="mt-4 text-base font-semibold text-fg-strong">{title}</h3>
      {description && <p className="mt-1 max-w-md text-sm text-fg-muted">{description}</p>}
      {action && <div className="mt-5 flex flex-wrap justify-center gap-2">{action}</div>}
    </div>
  );
}

export interface Crumb {
  label: ReactNode;
  href?: string;
}

export function Breadcrumb({ items }: { items: Crumb[] }) {
  return (
    <nav aria-label="Ruta de navegación">
      <ol className="flex flex-wrap items-center gap-1.5 text-sm text-fg-subtle">
        {items.map((item, index) => (
          <li key={index} className="flex items-center gap-1.5">
            {index > 0 && <ChevronRightIcon className="size-3.5 text-fg-faint" />}
            {item.href ? (
              <Link
                href={item.href}
                className="rounded-sm underline-offset-4 hover:text-fg-strong hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                {item.label}
              </Link>
            ) : (
              <span aria-current="page" className="font-medium text-fg">
                {item.label}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

export function PageHeader({
  title,
  description,
  actions,
  breadcrumb,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  breadcrumb?: Crumb[];
}) {
  return (
    <div className="space-y-3">
      {breadcrumb && <Breadcrumb items={breadcrumb} />}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-title font-semibold tracking-tight text-balance text-fg-strong">{title}</h1>
          {description && <p className="mt-1 text-sm text-fg-muted">{description}</p>}
        </div>
        {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </div>
  );
}

export function Card({
  title,
  description,
  children,
  className,
}: {
  title?: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cx('rounded-xl border border-line bg-surface shadow-panel', className)}>
      {title && (
        <header className="border-b border-line px-5 py-4">
          <h2 className="text-sm font-semibold text-fg-strong">{title}</h2>
          {description && <p className="mt-0.5 text-sm text-fg-subtle">{description}</p>}
        </header>
      )}
      <div className="p-5">{children}</div>
    </section>
  );
}
