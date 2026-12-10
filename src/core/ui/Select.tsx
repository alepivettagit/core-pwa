import React, { useId } from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { ChevronDown, AlertCircle } from 'lucide-react';

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  helperText?: string;
  containerClassName?: string;
}

/**
 * Controllo Select conforme a web-design-guidelines:
 * - Label collegata via htmlFor
 * - Colore di sfondo e testo espliciti (per compatibilità perfetta Windows dark mode)
 * - Chevron personalizzato ad alta nitidezza
 * - Focus-visible ring-2
 */
export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  (
    {
      label,
      error,
      helperText,
      id: customId,
      className,
      containerClassName,
      disabled,
      children,
      ...props
    },
    ref
  ) => {
    const generatedId = useId();
    const id = customId || generatedId;
    const errorId = `${id}-error`;

    return (
      <div className={twMerge('w-full flex flex-col gap-1.5', containerClassName)}>
        {label && (
          <label
            htmlFor={id}
            className="text-xs font-semibold text-text-secondary select-none flex items-center justify-between"
          >
            <span>{label}</span>
            {props.required && <span className="text-danger text-[11px]">*</span>}
          </label>
        )}

        <div className="relative flex items-center">
          <select
            ref={ref}
            id={id}
            disabled={disabled}
            aria-invalid={error ? 'true' : 'false'}
            aria-describedby={error ? errorId : undefined}
            className={twMerge(
              clsx(
                'w-full appearance-none bg-surface-2 text-text-main text-sm font-normal rounded-xl border transition-colors',
                'outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:border-transparent',
                'disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer',
                'pl-3.5 pr-10 py-2.5 min-h-[40px]',
                error
                  ? 'border-danger focus-visible:ring-danger'
                  : 'border-border-subtle hover:border-border-strong focus-visible:border-primary',
                className
              )
            )}
            {...props}
          >
            {children}
          </select>

          <div className="absolute right-3.5 flex items-center pointer-events-none text-text-muted">
            <ChevronDown className="w-4 h-4" aria-hidden="true" />
          </div>
        </div>

        {error ? (
          <p
            id={errorId}
            role="alert"
            className="text-xs text-danger flex items-center gap-1.5 mt-0.5"
          >
            <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </p>
        ) : helperText ? (
          <p className="text-xs text-text-muted mt-0.5">{helperText}</p>
        ) : null}
      </div>
    );
  }
);

Select.displayName = 'Select';
