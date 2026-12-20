import type { ReactNode } from "react";
import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { cva, type VariantProps } from "class-variance-authority";
import { Icon, type IconName } from "@/components/ui/Icon";
import { Spinner } from "@/components/ui/Spinner";
import { cn } from "@/lib/utils";

/**
 * shadcn/ui Button (Base UI), in the app's look: round pills, grey by default, navy for the
 * main action, soft red to delete. Every button has an icon before its label (pass `icon`).
 * `busy` swaps the icon for a spinner and disables the button while its work runs.
 */
const buttonVariants = cva(
  "inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full border-0 font-semibold whitespace-nowrap no-underline transition-colors select-none disabled:cursor-wait disabled:opacity-60 aria-disabled:cursor-wait aria-disabled:opacity-60",
  {
    variants: {
      variant: {
        default: "bg-secondary text-secondary-foreground hover:bg-mist-strong hover:text-secondary-foreground",
        primary: "bg-primary text-primary-foreground hover:bg-primary-strong hover:text-primary-foreground",
        destructive: "bg-danger-tint text-danger hover:bg-danger-tint-strong hover:text-danger",
        outline: "bg-surface text-ink hover:bg-mist hover:text-ink",
        ghost: "bg-transparent text-ink hover:bg-accent hover:text-accent-foreground",
        link: "min-h-0 bg-transparent px-0 text-primary underline-offset-4 hover:text-primary-strong hover:underline",
      },
      size: {
        default: "min-h-11 px-5 text-ui",
        sm: "min-h-[38px] px-4 text-sm",
        icon: "size-10 p-0 disabled:cursor-default disabled:opacity-40",
        "icon-sm": "size-8 p-0 disabled:cursor-default disabled:opacity-40",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

type ButtonProps = ButtonPrimitive.Props &
  VariantProps<typeof buttonVariants> & {
    /** The icon before the label. Every button has one; icon-only buttons need an aria-label. */
    icon?: IconName | ReactNode;
    /** Working: the icon becomes a spinner, the button is disabled and marked aria-busy. */
    busy?: boolean;
  };

function Button({ className, variant, size, icon, busy, disabled, children, ...props }: ButtonProps) {
  const small = size === "sm" || size === "icon-sm";
  const shown = busy ? (
    <Spinner size={small ? 16 : 18} />
  ) : typeof icon === "string" ? (
    <Icon name={icon as IconName} size={small ? 16 : 18} />
  ) : (
    icon
  );
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size }), className)}
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      {...props}
    >
      {shown}
      {children}
    </ButtonPrimitive>
  );
}

export { Button, buttonVariants, type ButtonProps };
