"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { checkUsername } from "@/app/profile/actions";
import { Icon } from "@/components/ui/Icon";
import type { Profile } from "@/lib/types";

type Check = "idle" | "checking" | "available" | "taken" | "format";

/** Name, username (checked while typing) and distance units. Field names match saveProfile. */
export function ProfileFields({
  profile,
  nameHint,
  fieldErrors = {},
}: {
  profile: Profile;
  nameHint?: string;
  fieldErrors?: Record<string, string>;
}) {
  const t = useTranslations("profile");
  const [username, setUsername] = useState(profile.username ?? "");
  const [check, setCheck] = useState<Check>("idle");

  useEffect(() => {
    const value = username.trim().toLowerCase();
    if (!value || value === profile.username) {
      setCheck("idle");
      return;
    }
    setCheck("checking");
    let live = true;
    const timer = setTimeout(async () => {
      const result = await checkUsername(value);
      if (live) setCheck(result);
    }, 400);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [username, profile.username]);

  const err = (k: string) => (fieldErrors[k] ? t(`errors.${fieldErrors[k]}` as "errors.saveFailed") : "");
  const shownUser = username.trim().toLowerCase() || "…";

  return (
    <>
      <label className="field">
        {t("name")}
        <input
          id="display_name"
          name="display_name"
          maxLength={80}
          autoComplete="name"
          defaultValue={profile.display_name ?? ""}
          placeholder={t("namePlaceholder")}
          aria-describedby="name-hint"
        />
        <span id="name-hint" className={fieldErrors.display_name ? "text-[13px] font-normal text-danger" : "hint"}>
          {err("display_name") || nameHint}
        </span>
      </label>

      <label className="field">
        {t("username")}
        <span className="flex items-center overflow-hidden rounded-lg border-[1.5px] border-line bg-surface focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-accent">
          <span className="pr-0.5 pl-3 text-base font-normal text-soft">/u/</span>
          <input
            id="username"
            name="username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={30}
            aria-describedby="username-status"
            className="min-h-11 flex-1 border-0 bg-transparent py-2 pr-3 text-base font-normal outline-none"
          />
        </span>
        <span id="username-status" aria-live="polite" className="text-[13px] font-medium">
          {fieldErrors.username ? (
            <span className="text-danger">{err("username")}</span>
          ) : check === "checking" ? (
            <span className="text-soft">{t("checking")}</span>
          ) : check === "available" ? (
            <span className="inline-flex items-center gap-1.5 text-ok">
              <Icon name="check" size={16} />
              {t("available")}
            </span>
          ) : check === "taken" ? (
            <span className="text-danger">{t("taken")}</span>
          ) : check === "format" ? (
            <span className="text-danger">{t("usernameRules")}</span>
          ) : (
            <span className="font-normal text-soft">{t("usernameHint", { username: shownUser })}</span>
          )}
        </span>
      </label>

      <fieldset className="grid gap-2">
        <legend className="mb-2 text-sm font-semibold">{t("units")}</legend>
        <div className="flex flex-wrap gap-2.5">
          {(["km", "mi"] as const).map((u) => (
            <label
              key={u}
              className="flex min-h-11 cursor-pointer items-center gap-2 rounded-full border-[1.5px] border-line px-4 font-semibold has-checked:border-accent"
            >
              <input
                type="radio"
                name="units"
                value={u}
                defaultChecked={profile.units === u}
                className="size-4 accent-accent"
              />
              {t(u)}
            </label>
          ))}
        </div>
      </fieldset>
    </>
  );
}
