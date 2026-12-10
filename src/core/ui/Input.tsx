import React, { useId } from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { AlertCircle } from 'lucide-react';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
  prefixIcon?: React.ReactNode;
  suffixIcon?: React.ReactNode;
  containerClassName?: string;
}

/**
 * Controllo di input conforme a web-design-guidelines:
 * - Label sempre collegata semanticamente tramite htmlFor
 * - Errori inline posizionati sotto il campo con role="alert"
 * - Focus ring visibile (ring-2 ring-primary)
 * - Nessun blocco di selezione o copia/incolla
 */
export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  (
    {
      label,
      error,
      helperText,
      prefixIcon,
      suffixIcon,
      id: customId,
      className,
      containerClassName,
      disabled,
      ...props
    },
    ref
  ) => {
    const generatedId = useId();
    const id = customId || generatedId;
    const errorId = `${id}-error`;
    const helperId = `${id}-helper`;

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
          {prefixIcon && (
            <div className="absolute left-3.5 flex items-center pointer-events-none text-text-muted shrink-0">
              {prefixIcon}
            </div>
          )}

          <input
            ref={ref}
            id={id}
            disabled={disabled}
            aria-invalid={error ? 'true' : 'false'}
            aria-describedby={
              error ? errorId : helperText ? helperId : undefined
            }
            className={twMerge(
              clsx(
                'w-full bg-surface-2 text-text-main text-sm font-normal rounded-xl border transition-colors',
                'placeholder:text-text-muted outline-none',
                'focus-visible:ring-2 focus-visible:ring-primary focus-visible:border-transparent',
                'disabled:opacity-50 disabled:cursor-not-allowed',
                prefixIcon ? 'pl-10' : 'pl-3.5',
                suffixIcon ? 'pr-10' : 'pr-3.5',
                'py-2.5 min-h-[40px]',
                error
                  ? 'border-danger focus-visible:ring-danger'
                  : 'border-border-subtle hover:border-border-strong focus-visible:border-primary',
                className
              )
            )}
            {...props}
          />

          {suffixIcon && (
            <div className="absolute right-3.5 flex items-center text-text-muted">
              {suffixIcon}
            </div>
          )}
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
          <p id={helperId} className="text-xs text-text-muted mt-0.5">
            {helperText}
          </p>
        ) : null}
      </div>
    );
  }
);

Input.displayName = 'Input';
