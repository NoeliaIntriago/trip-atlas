import "server-only";
import { AwsClient } from "aws4fetch";

/**
 * Cloudflare R2 (S3-compatible) for photos. Server-only: the keys never reach the browser.
 * The browser gets short-lived signed links to upload or view one file at a time.
 */
function config() {
  const { R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET } = process.env;
  if (!R2_ACCOUNT_ID || !R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY || !R2_BUCKET) {
    throw new Error("R2 is not configured: set the R2_* variables in .env.local");
  }
  return {
    base: `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com/${R2_BUCKET}`,
    client: new AwsClient({
      accessKeyId: R2_ACCESS_KEY_ID,
      secretAccessKey: R2_SECRET_ACCESS_KEY,
      service: "s3",
      region: "auto",
    }),
  };
}

const objectUrl = (base: string, key: string) => `${base}/${key.split("/").map(encodeURIComponent).join("/")}`;

/** A link the browser can upload one file to with PUT, valid for `seconds`. */
export async function signUpload(key: string, seconds = 900) {
  const { base, client } = config();
  const url = new URL(objectUrl(base, key));
  url.searchParams.set("X-Amz-Expires", String(seconds));
  const signed = await client.sign(new Request(url, { method: "PUT" }), { aws: { signQuery: true } });
  return signed.url;
}

/**
 * A link to view one file, always served as a JPEG. Links are signed from the start of the
 * current hour and last two hours, so the same photo keeps the same link for an hour and the
 * browser can cache it, while every link still stops working within two hours.
 */
export async function signView(key: string) {
  const { base, client } = config();
  const hour = new Date(Math.floor(Date.now() / 3_600_000) * 3_600_000);
  const url = new URL(objectUrl(base, key));
  url.searchParams.set("X-Amz-Expires", "7200");
  url.searchParams.set("response-content-type", "image/jpeg");
  url.searchParams.set("response-cache-control", "private, max-age=3600");
  const signed = await client.sign(new Request(url), {
    aws: { signQuery: true, datetime: hour.toISOString().replace(/[:-]|\.\d{3}/g, "") },
  });
  return signed.url;
}

/** Size and type of a stored file, or null if it isn't there. */
export async function headObject(key: string) {
  const { base, client } = config();
  const res = await client.fetch(objectUrl(base, key), { method: "HEAD" });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`R2 HEAD failed: ${res.status}`);
  return { bytes: Number(res.headers.get("content-length") ?? 0), type: res.headers.get("content-type") ?? "" };
}

export async function deleteObject(key: string) {
  const { base, client } = config();
  const res = await client.fetch(objectUrl(base, key), { method: "DELETE" });
  if (!res.ok && res.status !== 404) throw new Error(`R2 DELETE failed: ${res.status}`);
}

/** Deletes every file whose key starts with `prefix` (e.g. a whole trip's folder). */
export async function deletePrefix(prefix: string) {
  const { base, client } = config();
  let token: string | null = null;
  do {
    const url = new URL(base);
    url.searchParams.set("list-type", "2");
    url.searchParams.set("prefix", prefix);
    if (token) url.searchParams.set("continuation-token", token);
    const res = await client.fetch(url);
    if (!res.ok) throw new Error(`R2 list failed: ${res.status}`);
    const xml = await res.text();
    const keys = [...xml.matchAll(/<Key>([^<]+)<\/Key>/g)].map((m) => decodeXml(m[1]));
    token = /<IsTruncated>true<\/IsTruncated>/.test(xml)
      ? decodeXml(/<NextContinuationToken>([^<]+)<\/NextContinuationToken>/.exec(xml)?.[1] ?? "") || null
      : null;
    for (let i = 0; i < keys.length; i += 8) await Promise.all(keys.slice(i, i + 8).map(deleteObject));
  } while (token);
}

const decodeXml = (s: string) =>
  s
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
