import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { LoaderCircle } from "lucide-react";
import { cn } from "@/lib/cn";

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "sm" | "md" | "lg";

const VARIANTS: Record<Variant, string> = {
  primary: "metal-gold shadow-gold hover:brightness-110 active:brightness-95",
  secondary: "border border-line-strong bg-card text-ink hover:border-gold hover:text-gold-light",
  ghost: "text-muted hover:bg-surface hover:text-ink",
  danger: "border border-error/50 bg-error/10 text-error hover:bg-error/20",
};
const SIZES: Record<Size, string> = {
  sm: "min-h-9 whitespace-nowrap px-3 text-small",
  md: "min-h-11 px-4",
  lg: "min-h-13 px-6 text-base",
};

export function buttonClass({ variant = "primary", size = "md", block = false }: {
  variant?: Variant; size?: Size; block?: boolean;
} = {}) {
  return cn(
    "inline-flex items-center justify-center gap-2 rounded-md font-semibold transition-[filter,background-color,border-color,color] duration-150",
    "disabled:cursor-not-allowed disabled:opacity-45",
    VARIANTS[variant], SIZES[size], block && "w-full",
  );
}

type ButtonProps = ComponentProps<"button"> & { variant?: Variant; size?: Size; block?: boolean; loading?: boolean };

export function Button({ variant, size, block, loading, className, children, disabled, type = "button", ...props }: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(buttonClass({ variant, size, block }), className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}

type ButtonLinkProps = ComponentProps<typeof Link> & { variant?: Variant; size?: Size; block?: boolean };

export function ButtonLink({ variant, size, block, className, ...props }: ButtonLinkProps) {
  return <Link className={cn(buttonClass({ variant, size, block }), className)} {...props} />;
}

export function IconButton({ label, className, children, ...props }: ComponentProps<"button"> & { label: string; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cn("relative grid size-11 shrink-0 place-items-center rounded-md text-ink transition-colors hover:bg-surface hover:text-gold disabled:pointer-events-none disabled:opacity-40", className)}
      {...props}
    >
      {children}
    </button>
  );
}
