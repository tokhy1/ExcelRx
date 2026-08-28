import * as React from "react";
import { cn } from "./lib/utils";

export interface InputProps extends React.ComponentProps<"input"> {
  label?: string;
  error?: string;
}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, label, error, ...props }, ref) => {
    return (
      <div className="w-full">
        {label && (
          <label className="block text-sm font-semibold text-ink-primary mb-1.5">
            {label}
          </label>
        )}
        <input
          type={type}
          ref={ref}
          data-slot="input"
          className={cn(
            "w-full rounded-xl border border-slate-200 bg-surface-brand px-4 py-3 text-base text-ink-primary placeholder:text-ink-muted transition-colors outline-none",
            "focus:border-accent-brand focus:ring-2 focus:ring-accent-brand/20",
            "disabled:pointer-events-none disabled:opacity-50",
            error && "border-red-500 focus:border-red-500 focus:ring-red-200",
            className
          )}
          {...props}
        />
        {error && <p className="mt-1.5 text-xs font-semibold text-red-600">{error}</p>}
      </div>
    );
  }
);
Input.displayName = "Input";

export { Input };
