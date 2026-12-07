"use client";

import { useTranslations } from "next-intl";
import { useActionState } from "react";
import { sendMagicLink, signInWithGoogle, type LoginState } from "./actions";

export function LoginForm({ next, error }: { next: string; error?: string }) {
  const t = useTranslations("login");
  const [state, action, pending] = useActionState<LoginState, FormData>(sendMagicLink, {});

  if (state.sent) {
    return (
      <div className="panel">
        <h2 className="font-display text-2xl">{t("checkTitle")}</h2>
        <p className="mt-2 text-soft">
          {t.rich("checkBody", {
            email: state.sent,
            b: (chunks) => <strong className="text-ink">{chunks}</strong>,
          })}
        </p>
      </div>
    );
  }

  return (
    <div className="grid gap-4">
      <form action={signInWithGoogle}>
        <input type="hidden" name="next" value={next} />
        <button className="btn w-full" type="submit">{t("google")}</button>
      </form>
      <p className="text-center text-sm text-soft">{t("orEmail")}</p>
      <form action={action} className="grid gap-3">
        <input type="hidden" name="next" value={next} />
        <label className="field">
          {t("email")}
          <input id="email" name="email" type="email" autoComplete="email" required placeholder={t("emailPlaceholder")} />
        </label>
        <button className="btn btn-primary" type="submit" disabled={pending}>
          {pending ? t("sending") : t("send")}
        </button>
        <p role="alert" className="min-h-5 text-sm text-pin">
          {state.error ? t(`errors.${state.error}`) : error ? t("errors.signInFailed") : ""}
        </p>
      </form>
    </div>
  );
}
