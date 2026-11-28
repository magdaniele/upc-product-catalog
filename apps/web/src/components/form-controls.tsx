import type { ReactNode, SelectHTMLAttributes } from 'react';
import { AlertCircleIcon, ChevronDownIcon } from './icons';
import { cx } from './ui';

export function inputClass(invalid: boolean, className?: string): string {
  return cx(
    'block h-10 w-full rounded-lg border bg-canvas px-3 text-sm text-fg-strong transition placeholder:text-fg-subtle focus:ring-3 focus:outline-none disabled:cursor-not-allowed disabled:border-line-strong disabled:text-fg-faint',
    invalid ? 'border-danger focus:border-danger focus:ring-danger/25' : 'border-control focus:border-accent focus:ring-accent/25',
    className,
  );
}

/** Id del texto que describe el campo: el error si lo hay, si no la ayuda. */
export function describedBy(id: string, error?: string, hint?: ReactNode): string | undefined {
  if (error) {
    return `${id}-error`;
  }
  return hint ? `${id}-hint` : undefined;
}

export function FormField({
  id,
  label,
  hint,
  error,
  required = false,
  aside,
  children,
}: {
  id: string;
  label: ReactNode;
  hint?: ReactNode;
  error?: string;
  required?: boolean;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="block text-sm font-medium text-fg">
          {label}
          {required && (
            <span className="ml-0.5 text-danger" aria-hidden="true">
              *
            </span>
          )}
        </label>
        {aside}
      </div>
      <div className="mt-1.5">{children}</div>
      {error ? (
        <p id={`${id}-error`} className="mt-1.5 flex items-start gap-1.5 text-sm text-danger">
          <AlertCircleIcon className="mt-0.5 size-4 shrink-0" />
          <span>{error}</span>
        </p>
      ) : (
        hint && (
          <p id={`${id}-hint`} className="mt-1.5 text-sm text-fg-subtle">
            {hint}
          </p>
        )
      )}
    </div>
  );
}

export function Select({
  invalid = false,
  className,
  children,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement> & { invalid?: boolean }) {
  return (
    <div className="relative">
      <select className={inputClass(invalid, cx('appearance-none pr-9', className))} {...props}>
        {children}
      </select>
      <ChevronDownIcon className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-fg-subtle" />
    </div>
  );
}
