"use client";

import { useState } from "react";
import { DateField } from "@/components/ui/DateField";
import { Button } from "@/components/ui/button";
import { Combobox, ComboboxContent, ComboboxInput, ComboboxItem, ComboboxList } from "@/components/ui/combobox";
import { useConfirm } from "@/components/ui/ConfirmDialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
  DialogTrigger,
  DialogClose,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Field, FieldLabel } from "@/components/ui/field";
import { Icon } from "@/components/ui/Icon";
import { Toggle } from "@/components/ui/toggle";
import { Checkbox } from "@/components/ui/checkbox";
import { Empty, EmptyDescription, EmptyTitle } from "@/components/ui/empty";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { toast } from "@/components/ui/toast";
import { StopPhotos, TripPhotosProvider } from "@/components/TripPhotos";
import type { TripPhoto } from "@/lib/trip-photos";
import { single, ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

const swatch = (color: string) =>
  `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><rect width="400" height="300" fill="${color}"/></svg>`)}`;
const SAMPLE_PHOTOS: TripPhoto[] = ["#2f7d5b", "#b8361f", "#1f5f8b"].map((c, i) => ({
  id: `p${i}`,
  stopId: "s1",
  takenAt: `2026-03-1${i}T10:00:00`,
  width: 400,
  height: 300,
  thumb: swatch(c),
  src: swatch(c),
}));

const CITIES = ["Quito", "Cuenca", "Guayaquil", "Lima", "Bogotá", "Madrid"];

/** The pieces that open, press or pick. Popups open over the page in its own theme. */
export function Interactive() {
  const [theme, setTheme] = useState("light");
  const [chip, setChip] = useState("all");
  const [fav, setFav] = useState(false);
  const [date, setDate] = useState("2026-03-12");
  const [empty, setEmpty] = useState("");
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState("");
  const [answer, setAnswer] = useState("");
  const [check, setCheck] = useState(false);
  const [sent, setSent] = useState("");
  const [ask, confirmDialog] = useConfirm();

  return (
    <div className="grid gap-8 rounded-card border border-line p-5">
      <Group title="ToggleGroup, Toggle">
        <ToggleGroup variant="segment" aria-label="Tema" value={[theme]} onValueChange={single(setTheme)}>
          <ToggleGroupItem value="system">
            <Icon name="monitor" size={16} />
            Automático
          </ToggleGroupItem>
          <ToggleGroupItem value="light">
            <Icon name="sun" size={16} />
            Claro
          </ToggleGroupItem>
          <ToggleGroupItem value="dark">
            <Icon name="moon" size={16} />
            Oscuro
          </ToggleGroupItem>
        </ToggleGroup>
        <ToggleGroup aria-label="Periodo" value={[chip]} onValueChange={single(setChip)}>
          {["all", "2026", "2025"].map((v) => (
            <ToggleGroupItem key={v} value={v}>
              {v === "all" ? "Todos" : v}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <Toggle pressed={fav} onPressedChange={setFav}>
          <Icon name="star" size={16} className={fav ? "fill-current text-gold" : "text-gold"} />
          Favoritos
        </Toggle>
      </Group>

      <Group title="DropdownMenu">
        <DropdownMenu>
          <DropdownMenuTrigger render={<Button size="icon" icon="more" aria-label="Más opciones" />} />
          <DropdownMenuContent className="w-60">
            <DropdownMenuItem>
              <Icon name="edit" size={16} />
              Ponerle nombre
            </DropdownMenuItem>
            <DropdownMenuSub>
              <DropdownMenuSubTrigger>
                <Icon name="right" size={16} />
                Mover a otra base
              </DropdownMenuSubTrigger>
              <DropdownMenuSubContent className="w-48">
                {CITIES.slice(0, 3).map((c) => (
                  <DropdownMenuItem key={c}>
                    <Icon name="pin" size={16} className="text-danger" />
                    {c}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuSubContent>
            </DropdownMenuSub>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              variant="destructive"
              onClick={async () => {
                const yes = await ask({
                  title: "¿Eliminar la excursión?",
                  confirm: "Eliminar",
                  icon: "trash",
                  danger: true,
                });
                setAnswer(yes ? "Sí" : "No");
              }}
            >
              <Icon name="trash" size={16} />
              Eliminar excursión
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </Group>

      <Group title="AlertDialog (useConfirm), Dialog">
        <Button
          variant="destructive"
          icon="trash"
          onClick={async () => {
            const yes = await ask({
              title: "¿Eliminar este viaje?",
              body: "Se borran sus paradas y fotos. No se puede deshacer.",
              confirm: "Eliminar",
              icon: "trash",
              danger: true,
            });
            setAnswer(yes ? "Sí" : "No");
          }}
        >
          Preguntar
        </Button>
        {answer && <span className="text-sm text-soft">Respuesta: {answer}</span>}
        {confirmDialog}
        <Dialog>
          <DialogTrigger render={<Button icon="image">Abrir diálogo</Button>} />
          <DialogContent>
            <DialogTitle>Un diálogo</DialogTitle>
            <DialogDescription>Escape o un clic fuera lo cierran.</DialogDescription>
            <DialogFooter>
              <DialogClose render={<Button icon="x">Cerrar</Button>} />
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </Group>

      <Group title="Checkbox, RadioGroup, Empty">
        <form
          className="grid gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            setSent(JSON.stringify(Object.fromEntries(new FormData(e.currentTarget))));
          }}
        >
          <label className="flex min-h-10 items-center gap-2.5 text-ui">
            <Checkbox checked={check} onCheckedChange={setCheck} />
            Mostrar el mapa
          </label>
          <RadioGroup name="units" defaultValue="km" className="flex gap-2.5">
            {["km", "mi"].map((u) => (
              <label
                key={u}
                className="flex min-h-11 cursor-pointer items-center gap-2 rounded-full border-[1.5px] border-line px-4 font-semibold has-data-checked:border-primary"
              >
                <RadioGroupItem value={u} />
                {u === "km" ? "Kilómetros" : "Millas"}
              </label>
            ))}
          </RadioGroup>
          <Button type="submit" icon="send" size="sm">
            Enviar
          </Button>
          {sent && <code className="text-sm">{sent}</code>}
        </form>
        <Empty>
          <EmptyTitle>Aún no hay deseos</EmptyTitle>
          <EmptyDescription>Guarda lugares que quieras visitar.</EmptyDescription>
        </Empty>
      </Group>

      <Group title="Toast, fotos del viaje">
        <Button icon="star" onClick={() => toast.add({ title: "No se pudo guardar el favorito.", type: "error" })}>
          Mostrar aviso
        </Button>
        <TripPhotosProvider
          photos={SAMPLE_PHOTOS}
          stops={[{ id: "s1", name: "Quito" }]}
          tripId="sample"
          tripTitle="Ecuador"
          coverId={null}
          canEdit
        >
          <div className="w-72">
            <StopPhotos stopId="s1" name="Quito" />
          </div>
        </TripPhotosProvider>
      </Group>

      <Group title="Date Picker, Combobox">
        <Field className="w-56">
          <FieldLabel htmlFor="dev-date">Llegada</FieldLabel>
          <DateField id="dev-date" value={date} onChange={setDate} span={{ from: "2026-03-10", to: "2026-03-18" }} />
        </Field>
        <Field className="w-56">
          <FieldLabel htmlFor="dev-date-empty">Salida</FieldLabel>
          <DateField id="dev-date-empty" value={empty} onChange={setEmpty} min={date} />
        </Field>
        <Combobox<string>
          items={CITIES.filter((c) => c.toLowerCase().includes(query.toLowerCase()))}
          filter={null}
          value={null}
          onValueChange={(c) => c && (setPicked(c), setQuery(""))}
          inputValue={query}
          onInputValueChange={(v, d) => d.reason !== "item-press" && setQuery(v)}
          autoHighlight
        >
          <Field className="w-64">
            <FieldLabel htmlFor="dev-city">Ciudad {picked && `(elegida: ${picked})`}</FieldLabel>
            <ComboboxInput id="dev-city" placeholder="Escribe una ciudad" />
          </Field>
          <ComboboxContent>
            <ComboboxList>
              {(c: string) => (
                <ComboboxItem key={c} value={c}>
                  {c}
                </ComboboxItem>
              )}
            </ComboboxList>
          </ComboboxContent>
        </Combobox>
      </Group>
    </div>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="grid gap-3">
      <h2 className="text-xl font-extrabold">{title}</h2>
      <div className="flex flex-wrap items-end gap-3">{children}</div>
    </section>
  );
}
