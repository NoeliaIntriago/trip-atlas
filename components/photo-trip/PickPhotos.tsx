"use client";

import { useTranslations } from "next-intl";
import { Alert } from "@/components/ui/alert";
import { ButtonLink } from "@/components/ui/button";
import { FileDrop, FileInput } from "@/components/ui/file-drop";
import { Icon } from "@/components/ui/Icon";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";

/** First screen of "Empezar desde fotos": drop or choose photos; then "Leyendo n de m". */
export function PickPhotos({
  reading,
  readCount,
  readTotal,
  onFiles,
}: {
  reading: boolean;
  readCount: number;
  readTotal: number;
  onFiles: (files: FileList) => void;
}) {
  const t = useTranslations("fromPhotos");
  const tp = useTranslations("photos");
  return (
    <>
      {reading ? (
        <Alert as="p" bare className="flex items-center gap-2.5 text-lg font-semibold">
          <Spinner /> {t("reading", { n: readCount, total: readTotal })}
        </Alert>
      ) : (
        <div className="grid max-w-[640px] gap-4">
          <FileDrop
            as="label"
            onFiles={onFiles}
            className={(dragging) =>
              cn(
                "relative flex cursor-pointer flex-col items-center gap-2.5 rounded-xl border-2 border-dashed border-primary px-6 py-10 text-center has-focus-visible:outline-3 has-focus-visible:outline-primary",
                dragging ? "bg-primary-soft" : "bg-mist",
              )
            }
          >
            <span className="text-primary">
              <Icon name="upload" size={36} />
            </span>
            <strong className="text-xl">{tp("drop")}</strong>
            <span className="text-ui text-soft">{t("dropHint")}</span>
            <FileInput onFiles={onFiles} />
          </FileDrop>
          <p className="text-sm text-soft">{t("privacy")}</p>
          <ButtonLink href="/trips/new" icon="left" className="justify-self-start">
            {t("manual")}
          </ButtonLink>
        </div>
      )}
    </>
  );
}
