"use client";

import { useFormStatus } from "react-dom";
import { Button, type ButtonProps } from "@/components/ui/button";

/**
 * A submit button for a form whose action is a server action. While the form is sending,
 * every button is disabled and the one that was pressed shows a spinner in place of its icon.
 * With name/value, "pressed" means the sent form carries that pair (for forms with two buttons).
 */
export function SubmitButton({
  name,
  value,
  ...props
}: Omit<ButtonProps, "type" | "busy" | "value"> & { value?: string }) {
  const { pending, data } = useFormStatus();
  const busy = pending && (!name || data?.get(name) === value);
  return <Button type="submit" name={name} value={value} busy={busy} disabled={pending} {...props} />;
}
