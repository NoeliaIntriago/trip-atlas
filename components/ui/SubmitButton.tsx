"use client";

import type { ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { Icon, type IconName } from "@/components/ui/Icon";
import { Spinner } from "@/components/ui/Spinner";

/**
 * A submit button for a form whose action is a server action. While the form is sending,
 * every button is disabled and the one that was pressed shows a spinner in place of its icon.
 * With name/value, "pressed" means the sent form carries that pair (for forms with two buttons).
 */
export function SubmitButton({
  icon,
  children,
  className = "btn",
  name,
  value,
  formAction,
}: {
  icon: IconName | ReactNode;
  children: ReactNode;
  className?: string;
  name?: string;
  value?: string;
  formAction?: (form: FormData) => void | Promise<void>;
}) {
  const { pending, data } = useFormStatus();
  const busy = pending && (!name || data?.get(name) === value);
  return (
    <button
      type="submit"
      name={name}
      value={value}
      formAction={formAction}
      className={className}
      disabled={pending}
      aria-busy={busy || undefined}
    >
      {busy ? <Spinner /> : typeof icon === "string" ? <Icon name={icon as IconName} /> : icon}
      {children}
    </button>
  );
}
