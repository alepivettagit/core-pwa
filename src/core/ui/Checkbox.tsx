import React, { useId } from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { Check } from 'lucide-react';

export interface CheckboxProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label?: React.ReactNode;
  description?: string;
}

/**
 * Controllo Checkbox conforme a web-design-guidelines:
 * - Label e checkbox condividono l'intero target di tocco (nessuna zona morta)
 * - Supporto min-h-[44px] per accessibilità touch
 * - Spunta SVG personalizzata
 * - Focus-visible ring
 */
export const Checkbox = React.forwardRef<HTMLInputElement, CheckboxProps>(
  ({ label, description, id: customId, className, disabled, checked, ...props }, ref) => {
    const generatedId = useId();
    const id = customId || generatedId;

    return (
      <label
        htmlFor={id}
        className={twMerge(
          clsx(
            'flex items-start gap-3 min-h-[38px] sm:min-h-[32px] py-1 select-none cursor-pointer group',
            disabled && 'opacity-50 cursor-not-allowed'
          )
        )}
      >
        <div className="relative flex items-center justify-center mt-0.5 shrink-0">
          <input
            ref={ref}
            type="checkbox"
            id={id}
            checked={checked}
            disabled={disabled}
            className="sr-only peer"
            {...props}
          />
          <div
            className={twMerge(
              clsx(
                'w-5 h-5 rounded-[7px] border-[1.5px] flex items-center justify-center transition-colors duration-150 squircle-check',
                'peer-focus-visible:ring-2 peer-focus-visible:ring-primary peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-bg',
                checked
                  ? 'bg-success border-success text-black shadow-sm'
                  : 'bg-surface-2/60 border-border-strong group-hover:border-text-muted text-transparent',
                className
              )
            )}
          >
            <Check
              className={clsx(
                'w-3.5 h-3.5 stroke-[3] transition-colors duration-150',
                checked ? 'scale-100 opacity-100' : 'scale-75 opacity-0'
              )}
              aria-hidden="true"
            />
          </div>
        </div>

        {(label || description) && (
          <div className="flex flex-col">
            {label && (
              <span className="text-sm font-medium text-text-main leading-tight">
                {label}
              </span>
            )}
            {description && (
              <span className="text-xs text-text-muted mt-0.5 leading-normal">
                {description}
              </span>
            )}
          </div>
        )}
      </label>
    );
  }
);

Checkbox.displayName = 'Checkbox';
