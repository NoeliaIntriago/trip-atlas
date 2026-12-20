import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { Interactive } from "./Interactive";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Icon } from "@/components/ui/Icon";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { PageContainer } from "@/components/ui/PageContainer";
import { PageTitle } from "@/components/ui/PageTitle";
import { ProfileAvatar } from "@/components/ui/ProfileAvatar";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";

export const metadata: Metadata = { title: "Componentes", robots: { index: false } };

/**
 * Every shared component, side by side in light and dark. Development only: the page is a 404
 * in production. Texts are fixed samples, not translated.
 */
export default function ComponentsPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <PageContainer className="grid gap-8 pt-7 pb-16">
      <PageTitle>Componentes</PageTitle>
      <div className="grid gap-6 lg:grid-cols-2">
        <Sheet scheme="light" />
        <Sheet scheme="dark" />
      </div>
      <Interactive />
    </PageContainer>
  );
}

function Sheet({ scheme }: { scheme: "light" | "dark" }) {
  return (
    <div
      data-theme={scheme}
      className="grid content-start gap-8 rounded-card border border-line bg-background p-5 text-foreground"
    >
      <p className="text-meta font-semibold tracking-wide text-soft uppercase">
        {scheme === "light" ? "Claro" : "Oscuro"}
      </p>

      <Section title="Button">
        <Row>
          <Button icon="plus">Predeterminado</Button>
          <Button variant="primary" icon="save">
            Principal
          </Button>
          <Button variant="destructive" icon="trash">
            Eliminar
          </Button>
          <Button variant="outline" icon="edit">
            Blanco
          </Button>
          <Button variant="ghost" icon="settings">
            Fantasma
          </Button>
        </Row>
        <Row>
          <Button size="sm" icon="plus">
            Pequeño
          </Button>
          <Button size="sm" variant="primary" icon="send">
            Enviar
          </Button>
          <Button size="sm" variant="outline" icon="x">
            Cancelar
          </Button>
          <Button size="icon" icon="more" aria-label="Más opciones" />
          <Button size="icon-sm" icon="x" aria-label="Cerrar" />
        </Row>
        <Row>
          <Button variant="primary" icon="save" busy>
            Guardando…
          </Button>
          <Button icon="upload" disabled>
            Desactivado
          </Button>
          <Button variant="link" icon="link">
            Enlace
          </Button>
        </Row>
      </Section>

      <Section title="Alert">
        <Alert variant="destructive">
          <Icon name="x" />
          <AlertTitle>No se pudo guardar</AlertTitle>
          <AlertDescription>Revisa tu conexión e inténtalo de nuevo.</AlertDescription>
        </Alert>
        <Alert>
          <Icon name="check" />
          <AlertTitle>Cambios guardados</AlertTitle>
        </Alert>
        <Row>
          <Alert inline variant="success">
            <Icon name="check" size={16} />
            Guardado
          </Alert>
          <Alert inline variant="destructive">
            No se pudo guardar
          </Alert>
        </Row>
      </Section>

      <Section title="Field">
        <Field>
          <FieldLabel htmlFor={`name-${scheme}`}>Nombre</FieldLabel>
          <Input id={`name-${scheme}`} placeholder="Tu nombre" aria-describedby={`name-hint-${scheme}`} />
          <FieldDescription id={`name-hint-${scheme}`}>Así te verán en los viajes compartidos.</FieldDescription>
        </Field>
        <Field>
          <FieldLabel htmlFor={`mail-${scheme}`}>Correo</FieldLabel>
          <Input
            id={`mail-${scheme}`}
            defaultValue="no-es-un-correo"
            aria-invalid
            aria-describedby={`mail-err-${scheme}`}
          />
          <FieldError id={`mail-err-${scheme}`}>Escribe un correo válido.</FieldError>
        </Field>
        <Field>
          <FieldLabel htmlFor={`units-${scheme}`}>Unidades</FieldLabel>
          <NativeSelect id={`units-${scheme}`} defaultValue="km">
            <NativeSelectOption value="km">Kilómetros</NativeSelectOption>
            <NativeSelectOption value="mi">Millas</NativeSelectOption>
          </NativeSelect>
        </Field>
        <Field>
          <FieldLabel htmlFor={`note-${scheme}`}>Nota</FieldLabel>
          <Textarea id={`note-${scheme}`} rows={3} placeholder="Lo que quieras recordar" />
        </Field>
      </Section>

      <Section title="Spinner, Skeleton, Avatar">
        <Row>
          <Spinner label="Cargando" />
          <Spinner size={28} />
          <ProfileAvatar profile={SAMPLE_PROFILE} />
          <ProfileAvatar profile={SAMPLE_PROFILE} size={56} />
        </Row>
        <div className="grid gap-2">
          <Skeleton className="h-6 w-1/2" />
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-32 w-full rounded-card" />
        </div>
      </Section>

      <Section title="PageTitle">
        <PageTitle size="lg">Grande</PageTitle>
        <PageTitle>Mediano</PageTitle>
      </Section>
    </div>
  );
}

const SAMPLE_PROFILE = {
  id: "sample",
  username: "noelia",
  display_name: "Noelia",
  avatar_url: null,
  units: "km",
  onboarded_at: null,
} as const;

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="grid gap-3">
      <h2 className="text-xl font-extrabold">{title}</h2>
      {children}
    </section>
  );
}

function Row({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap items-center gap-2.5">{children}</div>;
}
