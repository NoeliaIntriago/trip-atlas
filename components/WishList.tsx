"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { addWish, deleteWish, setWishNote } from "@/app/wishes/actions";
import { AtlasMap, type MapTrip } from "@/components/AtlasMap";
import { PlaceSearch } from "@/components/PlaceSearch";
import { Empty, EmptyDescription, EmptyTitle } from "@/components/ui/empty";
import { Icon } from "@/components/ui/Icon";
import { useConfirm } from "@/components/ui/ConfirmDialog";
import { Stamp } from "@/components/ui/Stamp";
import { tripGradient } from "@/lib/trip-gradient";
import { haversineKm } from "@/lib/geo";
import type { Place, Wish } from "@/lib/types";
import { PageContainer } from "@/components/ui/PageContainer";
import { Button, ButtonLink } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { Card } from "@/components/ui/card";

/** The "Por visitar" page: add places, see them on the map, write a note, and turn one into a trip once you've been ("Ya lo visité"). */
export function WishList({ initial, trips, loadFailed }: { initial: Wish[]; trips: MapTrip[]; loadFailed: boolean }) {
  const t = useTranslations("wishes");
  const [wishes, setWishes] = useState(initial);
  const [adding, setAdding] = useState(false);
  // Said aloud by screen readers, and shown under the search box.
  const [status, setStatus] = useState<{ text: string; error?: boolean } | null>(null);

  async function add(p: Place) {
    const same = wishes.find((w) => w.place_name === p.name && haversineKm(w, p) < 5);
    if (same) {
      setStatus({ text: t("already", { place: p.name }) });
      document.getElementById(`wish-${same.id}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    setAdding(true);
    setStatus({ text: t("adding", { place: p.name }) });
    const saved = await addWish({
      place_name: p.name,
      region: p.region,
      country: p.country,
      country_code: p.country_code,
      lat: p.lat,
      lng: p.lng,
    });
    setAdding(false);
    if (!saved) {
      setStatus({ text: t("addFailed"), error: true });
      return;
    }
    setWishes((list) => [saved, ...list]);
    setStatus({ text: t("added", { place: saved.place_name }) });
  }

  return (
    <>
      <PageContainer as="section" className="flex flex-wrap items-end justify-between gap-4 pt-7 pb-5">
        <div>
          <h1 className="text-[clamp(36px,5vw,48px)] leading-none font-extrabold tracking-[-0.03em]">{t("title")}</h1>
          <p className="mt-2 text-lead text-soft">{t("subtitle", { count: wishes.length })}</p>
        </div>
        <div className="min-w-0 flex-[0_1_420px] max-sm:flex-auto">
          <fieldset disabled={adding} className="contents">
            <PlaceSearch id="wish-search" label={t("add")} onPick={add} />
          </fieldset>
          <Alert
            as="p"
            bare
            className={`mt-1.5 min-h-5 text-sm ${status?.error ? "font-semibold text-danger" : "text-soft"}`}
          >
            {status?.text}
          </Alert>
        </div>
      </PageContainer>

      <section className="border-y border-line">
        <AtlasMap
          trips={trips}
          pinsOnly
          fitWishes
          wishes={wishes.map((w) => ({ id: w.id, place: w.place_name, note: w.note, lat: w.lat, lng: w.lng }))}
          className="h-[clamp(260px,36vw,400px)]"
        />
      </section>
      <PageContainer as="p" className="flex flex-wrap gap-x-5 gap-y-1 pt-3 text-meta text-soft">
        <span className="flex items-center gap-1.5">
          <span aria-hidden="true" className="size-3 rounded-full border-[3px] border-primary bg-white" />
          {t("legendWish")}
        </span>
        <span className="flex items-center gap-1.5">
          <span aria-hidden="true" className="size-3 rounded-full border-2 border-white bg-pin" />
          {t("legendBeen")}
        </span>
      </PageContainer>

      <PageContainer className="pt-6 pb-16">
        {loadFailed ? (
          <Alert as="p" bare variant="destructive" className="rounded-card bg-danger-tint p-5 text-danger">
            {t("loadError")}
          </Alert>
        ) : wishes.length === 0 ? (
          <Empty className="gap-2">
            <EmptyTitle>{t("emptyTitle")}</EmptyTitle>
            <EmptyDescription>{t("emptyBody")}</EmptyDescription>
          </Empty>
        ) : (
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(250px,1fr))] gap-5">
            {wishes.map((w) => (
              <WishCard
                key={w.id}
                wish={w}
                onChange={(next) => setWishes((list) => list.map((x) => (x.id === next.id ? next : x)))}
                onRemoved={() => {
                  setWishes((list) => list.filter((x) => x.id !== w.id));
                  setStatus({ text: t("removed", { place: w.place_name }) });
                }}
              />
            ))}
          </ul>
        )}
      </PageContainer>
    </>
  );
}

function WishCard({ wish, onChange, onRemoved }: { wish: Wish; onChange: (w: Wish) => void; onRemoved: () => void }) {
  const t = useTranslations("wishes");
  const tc = useTranslations("common");
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(wish.note ?? "");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const [ask, dialog] = useConfirm();
  const where = [wish.region, wish.country].filter((x) => x && x !== wish.place_name).join(", ");
  const noteId = `wish-note-${wish.id}`;

  async function saveNote() {
    setBusy(true);
    setFailed(null);
    const ok = await setWishNote(wish.id, draft);
    setBusy(false);
    if (!ok) return setFailed(t("noteFailed"));
    onChange({ ...wish, note: draft.trim() || null });
    setEditing(false);
  }
  async function remove() {
    const yes = await ask({
      title: t("removeTitle", { place: wish.place_name }),
      body: t("removeBody"),
      confirm: t("remove"),
      icon: "trash",
      danger: true,
    });
    if (!yes) return;
    setBusy(true);
    setFailed(null);
    const ok = await deleteWish(wish.id);
    setBusy(false);
    if (!ok) return setFailed(t("removeFailed"));
    onRemoved();
  }

  return (
    <Card as="li" id={`wish-${wish.id}`} className="scroll-mt-5">
      <div className="relative h-[140px]" style={{ background: tripGradient(wish.id) }}>
        <div className="absolute top-2.5 right-2.5 opacity-85">
          <Stamp code={wish.country_code ?? "?"} year={t("soon")} size={46} />
        </div>
      </div>
      <div className="grid gap-2 px-4 pt-3.5 pb-4">
        <div>
          <h2 className="text-[22px] leading-[1.1] font-extrabold">{wish.place_name}</h2>
          {where && <p className="mt-0.5 text-meta text-soft">{where}</p>}
        </div>
        <fieldset disabled={busy} className="contents">
          {editing ? (
            <div className="grid gap-2">
              <label htmlFor={noteId} className="text-sm font-semibold">
                {t("noteLabel")}
              </label>
              <textarea
                id={noteId}
                rows={2}
                maxLength={280}
                autoFocus
                value={draft}
                placeholder={t("notePlaceholder")}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    setDraft(wish.note ?? "");
                    setEditing(false);
                  }
                }}
                className="rounded-lg border-[1.5px] border-line bg-surface px-3 py-2 text-ui leading-normal text-ink"
              />
              <div className="flex flex-wrap gap-2">
                <Button onClick={saveNote} variant="primary" size="sm" icon={<Icon name="save" size={16} />}>
                  {t("saveNote")}
                </Button>
                <Button
                  onClick={() => {
                    setDraft(wish.note ?? "");
                    setEditing(false);
                  }}
                  size="sm"
                >
                  {tc("cancel")}
                </Button>
              </div>
            </div>
          ) : wish.note ? (
            <p className="text-ui leading-normal break-words text-body">
              {wish.note}{" "}
              <button
                type="button"
                className="cursor-pointer border-0 bg-transparent p-0 text-sm font-semibold text-primary underline"
                onClick={() => setEditing(true)}
                aria-label={t("editNoteFor", { place: wish.place_name })}
              >
                {t("editNote")}
              </button>
            </p>
          ) : (
            <button
              type="button"
              className="flex cursor-pointer items-center gap-1.5 justify-self-start border-0 bg-transparent p-0 text-sm font-semibold text-primary"
              onClick={() => setEditing(true)}
              aria-label={t("addNoteFor", { place: wish.place_name })}
            >
              <Icon name="edit" size={16} />
              {t("addNote")}
            </button>
          )}
          <div className="mt-1 flex flex-wrap items-center gap-0.5">
            <ButtonLink
              href={`/trips/new?wish=${wish.id}`}
              size="sm"
              icon={<Icon name="check" size={16} />}
              className="px-3.5"
            >
              {t("plan")}
            </ButtonLink>
            {/* A quiet text button, so it fits on the row next to "Ya lo visité". */}
            <button
              type="button"
              className="flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-full border-0 bg-transparent px-1.5 text-sm font-semibold text-danger hover:bg-danger-tint disabled:opacity-60"
              onClick={remove}
              aria-label={t("removeFor", { place: wish.place_name })}
            >
              <Icon name="trash" size={16} />
              {t("remove")}
            </button>
          </div>
        </fieldset>
        {failed && (
          <Alert as="p" bare variant="destructive" className="text-sm font-semibold text-danger">
            {failed}
          </Alert>
        )}
      </div>
      {dialog}
    </Card>
  );
}
