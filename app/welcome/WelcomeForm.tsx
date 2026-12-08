"use client";

import { useTranslations } from "next-intl";
import { useActionState } from "react";
import { saveProfile, skipSetup, type ProfileState } from "@/app/profile/actions";
import { ProfileFields } from "@/components/ProfileFields";
import { Icon } from "@/components/ui/Icon";
import { Spinner } from "@/components/ui/Spinner";
import { SubmitButton } from "@/components/ui/SubmitButton";
import type { Profile } from "@/lib/types";

export function WelcomeForm({ profile, next, nameHint }: { profile: Profile; next: string; nameHint: string }) {
  const t = useTranslations("welcome");
  const tp = useTranslations("profile");
  const [state, action, pending] = useActionState<ProfileState, FormData>(saveProfile, {});
  return (
    <>
      <form action={action} className="grid gap-[18px]">
        <input type="hidden" name="setup" value="1" />
        <input type="hidden" name="next" value={next} />
        <ProfileFields profile={profile} nameHint={nameHint} fieldErrors={state.fieldErrors} />
        <p role="alert" className="min-h-5 text-sm text-danger">
          {state.error ? tp(`errors.${state.error}` as "errors.saveFailed") : ""}
        </p>
        <div className="flex flex-wrap items-center gap-4">
          <button type="submit" className="btn btn-primary" disabled={pending} aria-busy={pending || undefined}>
            {pending ? <Spinner /> : <Icon name="right" />}
            {t("submit")}
          </button>
        </div>
      </form>
      <form action={skipSetup}>
        <input type="hidden" name="next" value={next} />
        <SubmitButton icon="skip" className="btn btn-sm">
          {t("skip")}
        </SubmitButton>
      </form>
    </>
  );
}
