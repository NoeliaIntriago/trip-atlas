"use client";

import { useTranslations } from "next-intl";
import { useActionState } from "react";
import { saveProfile, type ProfileState } from "@/app/profile/actions";
import { ProfileFields } from "@/components/ProfileFields";
import { Icon } from "@/components/ui/Icon";
import { Spinner } from "@/components/ui/Spinner";
import type { Profile } from "@/lib/types";

export function SettingsForm({ profile }: { profile: Profile }) {
  const t = useTranslations("settings");
  const tp = useTranslations("profile");
  const [state, action, pending] = useActionState<ProfileState, FormData>(saveProfile, {});
  return (
    <form action={action} className="grid gap-[18px]">
      <ProfileFields profile={profile} fieldErrors={state.fieldErrors} />
      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" className="btn btn-primary" disabled={pending} aria-busy={pending || undefined}>
          {pending ? <Spinner /> : <Icon name="save" />}
          {pending ? t("saving") : t("save")}
        </button>
        <p role="status" className="text-sm">
          {state.error ? (
            <span className="text-danger">{tp(`errors.${state.error}` as "errors.saveFailed")}</span>
          ) : state.saved ? (
            <span className="inline-flex items-center gap-1.5 text-ok">
              <Icon name="check" size={16} />
              {t("saved")}
            </span>
          ) : null}
        </p>
      </div>
    </form>
  );
}
