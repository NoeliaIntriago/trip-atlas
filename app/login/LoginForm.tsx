"use client";

import { useActionState } from "react";
import { sendMagicLink, signInWithGoogle, type LoginState } from "./actions";

export function LoginForm({ next, error }: { next: string; error?: string }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(sendMagicLink, {});

  if (state.sent) {
    return (
      <div className="panel">
        <h2 className="font-display text-2xl">Check your email</h2>
        <p className="mt-2 text-soft">
          We sent a sign-in link to <strong className="text-ink">{state.sent}</strong>. Open it on this device.
        </p>
      </div>
    );
  }

  return (
    <div className="grid gap-4">
      <form action={signInWithGoogle}>
        <input type="hidden" name="next" value={next} />
        <button className="btn w-full" type="submit">Continue with Google</button>
      </form>
      <p className="text-center text-sm text-soft">or get a sign-in link by email</p>
      <form action={action} className="grid gap-3">
        <input type="hidden" name="next" value={next} />
        <label className="field">
          Email
          <input id="email" name="email" type="email" autoComplete="email" required placeholder="you@example.com" />
        </label>
        <button className="btn btn-primary" type="submit" disabled={pending}>
          {pending ? "Sending…" : "Email me a link"}
        </button>
        <p role="alert" className="min-h-5 text-sm text-pin">
          {state.error ?? (error ? "That sign-in didn't work. Try again." : "")}
        </p>
      </form>
    </div>
  );
}
