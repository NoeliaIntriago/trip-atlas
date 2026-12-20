"use client";

import { useTranslations } from "next-intl";
import { useActionState } from "react";
import { saveProfile, skipSetup, type ProfileState } from "@/app/profile/actions";
import { ProfileFields } from "@/components/ProfileFields";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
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
        <Alert inline variant="destructive" className="min-h-5">
          {state.error ? tp(`errors.${state.error}` as "errors.saveFailed") : ""}
        </Alert>
        <div className="flex flex-wrap items-center gap-4">
          <Button type="submit" variant="primary" icon="right" busy={pending}>
            {t("submit")}
          </Button>
        </div>
      </form>
      <form action={skipSetup}>
        <input type="hidden" name="next" value={next} />
        <SubmitButton icon="skip" size="sm">
          {t("skip")}
        </SubmitButton>
      </form>
    </>
  );
}
