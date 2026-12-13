"use client";

import { useTranslations } from "next-intl";
import { useActionState, useEffect, useRef, useState, type FormEvent } from "react";
import { useConfirm } from "@/components/ui/ConfirmDialog";
import { Icon } from "@/components/ui/Icon";
import { Spinner } from "@/components/ui/Spinner";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { INVITE_LIMIT } from "@/lib/invites";
import { cancelInvite, invitePerson, type InviteState } from "./actions";

export type SentInvite = { email: string; created_at: string; joined: boolean };

/**
 * "Invitar a alguien": adds an email to the invite list (up to INVITE_LIMIT per person), then
 * gives the sign-in link to send them. Lists the invites you sent; pending ones can be taken back.
 */
export function InviteSection({ invites, loginUrl }: { invites: SentInvite[]; loginUrl: string }) {
  const t = useTranslations("settings");
  const [state, action, pending] = useActionState<InviteState, FormData>(invitePerson, {});
  const left = Math.max(0, INVITE_LIMIT - invites.length);
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.invited) formRef.current?.reset();
  }, [state]);

  return (
    <div className="grid gap-4">
      <p className="text-body">{t("inviteHint")}</p>

      {left > 0 ? (
        <form ref={formRef} action={action} className="grid gap-2">
          <div className="flex flex-wrap items-end gap-2.5">
            <label className="field min-w-0 flex-1 basis-60">
              {t("inviteEmail")}
              <input name="email" type="email" required autoComplete="off" placeholder={t("inviteEmailPlaceholder")} />
            </label>
            <button type="submit" className="btn btn-primary" disabled={pending} aria-busy={pending || undefined}>
              {pending ? <Spinner /> : <Icon name="send" />}
              {t("invite")}
            </button>
          </div>
          <p className="hint">{t("inviteLeft", { count: left })}</p>
        </form>
      ) : (
        <p className="text-sm text-soft">{t("inviteNoneLeft", { count: INVITE_LIMIT })}</p>
      )}

      <div role="status" aria-live="polite">
        {state.error ? (
          <p className="text-sm text-danger">{t(`inviteErrors.${state.error}`)}</p>
        ) : state.already ? (
          <p className="text-sm text-body">{t("inviteAlready", { email: state.already })}</p>
        ) : state.invited ? (
          <InviteLink email={state.invited} emailed={Boolean(state.emailed)} url={loginUrl} />
        ) : null}
      </div>

      {invites.length > 0 && <InviteList invites={invites} />}
    </div>
  );
}

function InviteLink({ email, emailed, url }: { email: string; emailed: boolean; url: string }) {
  const t = useTranslations("settings");
  const [copied, setCopied] = useState(false);
  const [canShare, setCanShare] = useState(false);
  useEffect(() => setCanShare("share" in navigator), []);
  const message = t("inviteMessage", { url });
  const copy = async () => {
    const done = () => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    };
    try {
      // navigator.clipboard exists only on https and localhost; on a plain http address
      // (another device on the same network) fall back to selecting the text and copying it.
      await navigator.clipboard.writeText(message);
      done();
    } catch {
      const box = document.getElementById("invite-message") as HTMLTextAreaElement | null;
      box?.focus();
      box?.select();
      if (document.execCommand?.("copy")) done();
    }
  };
  return (
    <div className="grid gap-2 rounded-lg bg-mist p-3.5">
      <label htmlFor="invite-message" className="text-sm font-semibold">
        <span className="inline-flex items-center gap-1.5 text-ok">
          <Icon name="check" size={16} />
          {emailed ? t("invitedEmailed", { email }) : t("invited", { email })}
        </span>
        <span className="block font-normal text-soft">{emailed ? t("invitedEmailedHint") : t("invitedHint")}</span>
      </label>
      <textarea
        id="invite-message"
        readOnly
        rows={3}
        value={message}
        onFocus={(e) => e.target.select()}
        className="w-full min-w-0 resize-none rounded-lg border-[1.5px] border-line bg-surface px-3 py-2 text-[15px]"
      />
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className="btn btn-sm btn-primary" onClick={copy}>
          <Icon name={copied ? "check" : "link"} size={16} />
          {copied ? t("inviteCopied") : t("inviteCopy")}
        </button>
        {canShare && (
          <button
            type="button"
            className="btn btn-sm btn-white"
            onClick={() => navigator.share({ title: "Trip Atlas", text: message }).catch(() => null)}
          >
            <Icon name="send" size={16} />
            {t("inviteShare")}
          </button>
        )}
      </div>
    </div>
  );
}

function InviteList({ invites }: { invites: SentInvite[] }) {
  const t = useTranslations("settings");
  const [ask, dialog] = useConfirm();
  const confirmed = useRef(false);
  const askFirst = (email: string) => async (e: FormEvent<HTMLFormElement>) => {
    if (confirmed.current) {
      confirmed.current = false;
      return;
    }
    e.preventDefault();
    const form = e.currentTarget;
    const yes = await ask({
      title: t("inviteCancelTitle", { email }),
      body: t("inviteCancelBody"),
      confirm: t("inviteCancel"),
      icon: "x",
      danger: true,
    });
    if (!yes) return;
    confirmed.current = true;
    form.requestSubmit();
  };
  return (
    <div className="grid gap-1.5">
      <h3 className="text-sm font-semibold">{t("invitesSent")}</h3>
      <ul className="grid divide-y divide-line rounded-lg border border-line">
        {invites.map((i) => (
          <li key={i.email} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3.5 py-2.5">
            <span className="min-w-0 flex-1 truncate font-medium">{i.email}</span>
            {i.joined ? (
              <span className="inline-flex items-center gap-1 text-sm text-ok">
                <Icon name="check" size={16} />
                {t("inviteJoined")}
              </span>
            ) : (
              <>
                <span className="text-sm text-soft">{t("invitePending")}</span>
                <form action={cancelInvite.bind(null, i.email)} onSubmit={askFirst(i.email)}>
                  <SubmitButton icon="x" className="btn btn-sm btn-white">
                    {t("inviteCancel")}
                  </SubmitButton>
                </form>
              </>
            )}
          </li>
        ))}
      </ul>
      {dialog}
    </div>
  );
}
