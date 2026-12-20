"use client";

import { useTranslations } from "next-intl";
import { useActionState, useState } from "react";
import { GoogleLogo } from "@/components/ui/GoogleLogo";
import { Icon } from "@/components/ui/Icon";
import { Spinner } from "@/components/ui/Spinner";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { sendMagicLink, signInWithGoogle, type LoginState } from "./actions";

export function LoginForm({ next, error }: { next: string; error?: string }) {
  const t = useTranslations("login");
  const [state, action, pending] = useActionState<LoginState, FormData>(sendMagicLink, {});
  // "Use another email" hides this result until the next one arrives.
  const [dismissed, setDismissed] = useState<LoginState | null>(null);
  const sent = state.sent && state !== dismissed ? state.sent : null;

  if (sent) {
    return (
      <div className="grid gap-4">
        <span className="inline-grid size-14 place-items-center rounded-full bg-mist text-primary">
          <Icon name="mail" size={28} />
        </span>
        <h1 className="text-[40px] leading-[1.05] font-extrabold tracking-[-0.03em]">{t("checkTitle")}</h1>
        <p className="text-base leading-relaxed text-body">
          {t.rich("checkBody", { email: sent, b: (chunks) => <strong className="text-ink">{chunks}</strong> })}
        </p>
        <form action={action} className="flex flex-wrap gap-2.5">
          <input type="hidden" name="email" value={sent} />
          <input type="hidden" name="next" value={next} />
          <input type="hidden" name="resend" value="1" />
          <button className="btn" type="submit" disabled={pending} aria-busy={pending || undefined}>
            {pending ? <Spinner /> : <Icon name="refresh" />}
            {pending ? t("sending") : t("resend")}
          </button>
          <button className="btn" type="button" onClick={() => setDismissed(state)}>
            <Icon name="mail" />
            {t("otherEmail")}
          </button>
        </form>
        <p role="status" className="min-h-5 text-sm text-soft">
          {state.error ? (
            <span className="text-danger">{t(`errors.${state.error}`)}</span>
          ) : state.resent ? (
            t("resent")
          ) : (
            t("checkHint")
          )}
        </p>
      </div>
    );
  }

  const shownError =
    (state !== dismissed ? state.error : undefined) ??
    (error === "notInvited" || error === "otherBrowser" || error === "linkExpired"
      ? error
      : error
        ? "signInFailed"
        : undefined);

  return (
    <div className="grid gap-5">
      <div className="grid gap-2">
        <h1 className="text-[40px] leading-[1.05] font-extrabold tracking-[-0.03em]">{t("title")}</h1>
        <p className="text-base leading-relaxed text-body">{t("subtitle")}</p>
      </div>
      <form action={signInWithGoogle}>
        <input type="hidden" name="next" value={next} />
        <SubmitButton icon={<GoogleLogo />} className="btn w-full">
          {t("google")}
        </SubmitButton>
      </form>
      <div className="flex items-center gap-3 text-sm text-soft">
        <span className="h-px flex-1 bg-line" />
        {t("orEmail")}
        <span className="h-px flex-1 bg-line" />
      </div>
      <form action={action} className="grid gap-3">
        <input type="hidden" name="next" value={next} />
        <label className="field">
          {t("email")}
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
            placeholder={t("emailPlaceholder")}
          />
        </label>
        <button className="btn btn-primary" type="submit" disabled={pending} aria-busy={pending || undefined}>
          {pending ? <Spinner /> : <Icon name="send" />}
          {pending ? t("sending") : t("send")}
        </button>
        <p className="hint">{t("hint")}</p>
        <p role="alert" className="min-h-5 text-sm text-danger">
          {shownError ? t(`errors.${shownError}`) : ""}
        </p>
      </form>
    </div>
  );
}
