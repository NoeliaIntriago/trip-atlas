"use client";

import { useTranslations } from "next-intl";
import { useActionState } from "react";
import { saveProfile, type ProfileState } from "@/app/profile/actions";
import { ProfileFields } from "@/components/ProfileFields";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/Icon";
import type { Profile } from "@/lib/types";

export function SettingsForm({ profile }: { profile: Profile }) {
  const t = useTranslations("settings");
  const tp = useTranslations("profile");
  const [state, action, pending] = useActionState<ProfileState, FormData>(saveProfile, {});
  return (
    <form action={action} className="grid gap-[18px]">
      <ProfileFields profile={profile} fieldErrors={state.fieldErrors} />
      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" variant="primary" icon="save" busy={pending}>
          {pending ? t("saving") : t("save")}
        </Button>
        {state.error ? (
          <Alert inline variant="destructive">
            {tp(`errors.${state.error}` as "errors.saveFailed")}
          </Alert>
        ) : (
          <Alert inline variant="success">
            {state.saved && (
              <>
                <Icon name="check" size={16} />
                {t("saved")}
              </>
            )}
          </Alert>
        )}
      </div>
    </form>
  );
}
