import { emailLayout } from "@/lib/email-layout";

/** The texts of an invite email, already translated (messages: "inviteEmail"). */
export type InviteEmailText = {
  subject: string;
  preview: string;
  heading: string;
  body: string;
  button: string;
  linkHint: string;
  footer: string;
};

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/**
 * Builds the invite email. Every text can hold the inviter's own name, so all of it is escaped;
 * the link is ours (the site's /login page).
 */
export function buildInviteEmail(text: InviteEmailText, siteUrl: string, lang: string) {
  const t = Object.fromEntries(Object.entries(text).map(([k, v]) => [k, escapeHtml(v)])) as InviteEmailText;
  const site = escapeHtml(siteUrl);
  const loginUrl = `${siteUrl}/login`;
  const html = emailLayout({
    lang,
    siteUrl: site,
    url: escapeHtml(loginUrl),
    preview: t.preview,
    heading: t.heading,
    bodyHtml: t.body
      .split("\n\n")
      .map((para) => `<p style="margin:0 0 12px;">${para}</p>`)
      .join(""),
    button: t.button,
    linkHint: t.linkHint,
    footer: t.footer,
  });
  const plain = `${text.heading}\n\n${text.body}\n\n${text.button}: ${loginUrl}\n\n${text.footer}`;
  return { subject: text.subject, html, text: plain };
}
