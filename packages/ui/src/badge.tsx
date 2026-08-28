import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "@radix-ui/react-slot";
import { cn } from "./lib/utils";

const badgeVariants = cva(
  "inline-flex w-fit shrink-0 items-center justify-center gap-1 overflow-hidden rounded-full border px-2.5 py-0.5 text-xs font-bold whitespace-nowrap transition-colors [&>svg]:size-3",
  {
    variants: {
      variant: {
        default: "border-transparent bg-primary-brand text-surface-brand",
        secondary: "border-transparent bg-accent-brand/15 text-accent-brand",
        accent: "border-transparent bg-accent-soft/20 text-ink-primary font-bold",
        destructive: "border-transparent bg-red-100 text-red-700",
        outline: "border-slate-200 text-ink-secondary bg-transparent",
        pom: "border-accent-brand/30 bg-accent-brand/10 text-accent-brand font-extrabold",
        prescription: "border-accent-brand/30 bg-accent-brand/10 text-accent-brand font-extrabold",
        otc: "border-emerald-200 bg-emerald-50 text-emerald-700 font-bold",
        success: "border-transparent bg-emerald-100 text-emerald-800",
        warning: "border-transparent bg-amber-100 text-amber-800",
        error: "border-transparent bg-red-100 text-red-700",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {
  asChild?: boolean;
}

function Badge({ className, variant, asChild = false, ...props }: BadgeProps) {
  const Comp = asChild ? Slot : "span";
  return (
    <Comp
      data-slot="badge"
      className={cn(badgeVariants({ variant }), className)}
      {...props}
    />
  );
}

export { Badge, badgeVariants };
