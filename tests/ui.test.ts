import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";

const html = (el: Parameters<typeof renderToStaticMarkup>[0]) => renderToStaticMarkup(el);

describe("Alert", () => {
  it("announces errors at once and other messages politely", () => {
    expect(html(h(Alert, { variant: "destructive" }, "x"))).toContain('role="alert"');
    expect(html(h(Alert, { variant: "success" }, "x"))).toContain('role="status"');
    expect(html(h(Alert, null, "x"))).toContain('role="status"');
  });

  it("keeps a role that is passed in", () => {
    expect(html(h(Alert, { variant: "destructive", role: "none" }, "x"))).toContain('role="none"');
  });
});

describe("Button", () => {
  it("draws its icon before the label", () => {
    const out = html(h(Button, { icon: "save" }, "Guardar"));
    expect(out.indexOf("<svg")).toBeGreaterThan(-1);
    expect(out.indexOf("<svg")).toBeLessThan(out.indexOf("Guardar"));
  });

  it("while busy: disabled, aria-busy, and a spinner instead of the icon", () => {
    const idle = html(h(Button, { icon: "save" }, "Guardar"));
    const busy = html(h(Button, { icon: "save", busy: true }, "Guardar"));
    expect(idle).not.toContain("aria-busy");
    expect(busy).toContain('aria-busy="true"');
    expect(busy).toContain("disabled");
    expect(busy).toContain("animate-spin");
    expect(idle).not.toContain("animate-spin");
  });
});

describe("FieldError", () => {
  it("renders nothing without a message", () => {
    expect(html(h(FieldError, null))).toBe("");
    expect(html(h(FieldError, null, "Escribe un correo válido."))).toContain('role="alert"');
  });
});
