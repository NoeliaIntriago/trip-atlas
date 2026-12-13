import { describe, expect, it } from "vitest";
import { buildInviteEmail } from "@/lib/invite-email";

const text = {
  subject: "Ana <b> invited you",
  intro: "Ana <script>alert(1)</script> invited you",
  body: "Sign in with this email.",
  button: "Open Trip Atlas",
  footer: "Didn't expect this? Ignore it.",
};

describe("buildInviteEmail", () => {
  it("escapes the inviter's name in the HTML", () => {
    const { html } = buildInviteEmail(text, "https://atlas.example/login");
    expect(html).not.toContain("<script>");
    expect(html).toContain("Ana &lt;script&gt;alert(1)&lt;/script&gt; invited you");
    expect(html).toContain('href="https://atlas.example/login"');
  });
  it("keeps the plain text readable, with the link", () => {
    const mail = buildInviteEmail(text, "https://atlas.example/login");
    expect(mail.text).toContain("Open Trip Atlas: https://atlas.example/login");
    expect(mail.subject).toBe("Ana <b> invited you");
  });
});
