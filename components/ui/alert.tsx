import type { ComponentProps } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

/**
 * shadcn/ui Alert in the app's colours. A box by default; `inline` drops the box for a one-line
 * message beside a button. Errors are announced at once (role="alert"); other messages wait
 * their turn (role="status"). Pass `role` to override.
 */
const alertVariants = cva("group/alert relative w-full text-left text-sm", {
  variants: {
    variant: {
      default: "text-body",
      destructive: "text-danger",
      success: "text-ok",
    },
    inline: {
      false:
        "grid gap-0.5 rounded-lg px-3.5 py-2.5 has-[>svg]:grid-cols-[auto_1fr] has-[>svg]:gap-x-2 *:[svg]:row-span-2 *:[svg]:translate-y-0.5",
      true: "inline-flex w-auto items-center gap-1.5",
    },
  },
  compoundVariants: [
    { variant: "default", inline: false, className: "bg-mist" },
    { variant: "destructive", inline: false, className: "bg-danger-tint" },
    { variant: "success", inline: false, className: "bg-mist" },
  ],
  defaultVariants: { variant: "default", inline: false },
});

type AlertProps = ComponentProps<"div"> &
  VariantProps<typeof alertVariants> & {
    /** The element to render: a div by default; p or span for a message inside text. */
    as?: "div" | "p" | "span";
    /** Only the role: no box, layout or colour, for a message styled where it stands. */
    bare?: boolean;
  };

function Alert({ className, variant, inline, role, as: Tag = "div", bare, ...props }: AlertProps) {
  return (
    <Tag
      data-slot="alert"
      role={role ?? (variant === "destructive" ? "alert" : "status")}
      className={bare ? className : cn(alertVariants({ variant, inline }), className)}
      {...props}
    />
  );
}

function AlertTitle({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="alert-title"
      className={cn("font-semibold group-has-[>svg]/alert:col-start-2 [&_a]:underline", className)}
      {...props}
    />
  );
}

function AlertDescription({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="alert-description"
      className={cn("text-sm text-body group-has-[>svg]/alert:col-start-2 [&_a]:underline", className)}
      {...props}
    />
  );
}

export { Alert, AlertTitle, AlertDescription };
