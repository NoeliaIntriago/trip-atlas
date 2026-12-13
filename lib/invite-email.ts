/** The texts of an invite email, already translated (messages: "inviteEmail"). */
export type InviteEmailText = { subject: string; intro: string; body: string; button: string; footer: string };

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/**
 * Builds the invite email. Every text can hold the inviter's own name, so all of it is escaped;
 * the link is ours (the site's /login page).
 */
export function buildInviteEmail(text: InviteEmailText, loginUrl: string) {
  const t = Object.fromEntries(Object.entries(text).map(([k, v]) => [k, escapeHtml(v)])) as InviteEmailText;
  const url = escapeHtml(loginUrl);
  const html = `<!doctype html>
<html><body style="margin:0;padding:24px;background:#f6f4ef;font-family:Archivo,Helvetica,Arial,sans-serif;color:#1d1b16">
  <div style="max-width:480px;margin:0 auto;background:#ffffff;border-radius:16px;padding:28px">
    <p style="margin:0 0 6px;font-size:13px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#6b665c">Trip Atlas</p>
    <h1 style="margin:0 0 14px;font-size:24px;line-height:1.2">${t.intro}</h1>
    <p style="margin:0 0 22px;font-size:16px;line-height:1.5">${t.body}</p>
    <a href="${url}" style="display:inline-block;background:#1d1b16;color:#ffffff;text-decoration:none;font-weight:600;padding:12px 22px;border-radius:999px">${t.button}</a>
    <p style="margin:22px 0 0;font-size:13px;line-height:1.5;color:#6b665c">${t.footer}<br><a href="${url}" style="color:#6b665c">${url}</a></p>
  </div>
</body></html>`;
  const plain = `${text.intro}\n\n${text.body}\n\n${text.button}: ${loginUrl}\n\n${text.footer}`;
  return { subject: text.subject, html, text: plain };
}
