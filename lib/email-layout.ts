/**
 * The look shared by every Trip Atlas email: the app's colours (navy accent on mist), the app icon
 * and name, one heading, one button. Tables and inline styles, because that is what mail apps
 * (Outlook, Gmail) still render reliably. supabase/templates/*.html copy this layout by hand.
 */
import { colors } from "./colors";

export type EmailParts = {
  /** Shown in the inbox list next to the subject; not shown in the email itself. */
  preview: string;
  heading: string;
  /** Already-escaped HTML: paragraphs may hold <strong>. */
  bodyHtml: string;
  button: string;
  url: string;
  /** Already escaped. */
  footer: string;
  linkHint: string;
  siteUrl: string;
  lang: string;
};

const C = {
  mist: colors.mist,
  card: colors.white,
  ink: colors.ink,
  body: colors.body,
  soft: colors.soft,
  line: colors.line,
  accent: colors.primary.light,
  pin: colors.pin,
};
const FONT = "Archivo,'Helvetica Neue',Helvetica,Arial,sans-serif";

export function emailLayout(p: EmailParts) {
  return `<!doctype html>
<html lang="${p.lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>${p.heading}</title>
</head>
<body style="margin:0;padding:0;background:${C.mist};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${p.preview}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.mist};">
  <tr><td align="center" style="padding:32px 16px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;">
      <tr><td style="padding:0 4px 18px;">
        <table role="presentation" cellpadding="0" cellspacing="0"><tr>
          <td style="vertical-align:middle;"><img src="${p.siteUrl}/apple-icon.png" width="36" height="36" alt="" style="display:block;border:0;border-radius:9px;"></td>
          <td style="vertical-align:middle;padding-left:10px;font-family:${FONT};font-size:19px;font-weight:800;letter-spacing:-0.02em;color:${C.accent};">Trip Atlas</td>
        </tr></table>
      </td></tr>
      <tr><td style="background:${C.card};border-radius:18px;padding:36px 32px 32px;border-top:4px solid ${C.accent};">
        <h1 style="margin:0 0 14px;font-family:${FONT};font-size:28px;line-height:1.15;font-weight:800;letter-spacing:-0.02em;color:${C.ink};">${p.heading}</h1>
        <div style="font-family:${FONT};font-size:16px;line-height:1.55;color:${C.body};">${p.bodyHtml}</div>
        <table role="presentation" cellpadding="0" cellspacing="0" style="margin:26px 0 4px;"><tr>
          <td style="border-radius:999px;background:${C.accent};">
            <a href="${p.url}" style="display:inline-block;padding:14px 28px;font-family:${FONT};font-size:16px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:999px;">${p.button}&nbsp;&rarr;</a>
          </td>
        </tr></table>
        <p style="margin:26px 0 0;padding-top:18px;border-top:1px solid ${C.line};font-family:${FONT};font-size:13px;line-height:1.5;color:${C.soft};">${p.linkHint}<br><a href="${p.url}" style="color:${C.accent};word-break:break-all;">${p.url}</a></p>
      </td></tr>
      <tr><td style="padding:18px 8px 0;font-family:${FONT};font-size:12px;line-height:1.5;color:${C.soft};text-align:center;">
        <span style="color:${C.pin};">&#9679;</span>&nbsp; ${p.footer}
      </td></tr>
    </table>
  </td></tr>
</table>
</body>
</html>`;
}
