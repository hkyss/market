import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import type { ButtonHTMLAttributes } from "react";
import { cn } from "./cn";

const button = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md font-medium transition-[background-color,border-color,color,opacity] duration-150 ease-[var(--ease-out-quint)] disabled:pointer-events-none disabled:opacity-45 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary:
          "bg-[var(--accent)] text-[var(--accent-content)] hover:opacity-90 active:opacity-80",
        solid:
          "bg-[var(--surface-inverse)] text-[var(--content-inverse)] hover:opacity-90 active:opacity-80",
        outline:
          "border border-[var(--line-strong)] bg-transparent text-[var(--content)] hover:bg-[var(--surface-sunken)]",
        ghost: "bg-transparent text-[var(--content)] hover:bg-[var(--surface-sunken)]",
        link: "bg-transparent text-[var(--content)] underline underline-offset-4 decoration-[var(--line-strong)] hover:decoration-[var(--accent)]",
        critical: "bg-[var(--color-critical)] text-white hover:opacity-90"
      },
      size: {
        sm: "h-8 px-3 text-xs [&_svg]:size-3.5",
        md: "h-10 px-4 text-sm [&_svg]:size-4",
        lg: "h-12 px-6 text-base [&_svg]:size-[1.125rem]",
        icon: "size-10 [&_svg]:size-4",
        "icon-sm": "size-8 [&_svg]:size-3.5"
      }
    },
    defaultVariants: { variant: "primary", size: "md" }
  }
);

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof button> {
  asChild?: boolean;
}

export function Button({
  className,
  variant,
  size,
  asChild = false,
  type = "button",
  ...props
}: ButtonProps) {
  const Component = asChild ? Slot : "button";
  return (
    <Component
      className={cn(button({ variant, size }), className)}
      {...(asChild ? {} : { type })}
      {...props}
    />
  );
}

export { button as buttonVariants };
