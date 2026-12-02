// Rotating QR codes (24c-rotating-qr.sql, the app's RotatingQR): RFC 6238 TOTP with HMAC-SHA-256 and 30-second steps,
// worked out in the browser from the pint's secret. The secret is kept in memory only, never stored.

export const STEP_SECONDS = 30;

/** The 6 digits for this moment (or any unix time in seconds) */
export async function totp(secret: Uint8Array, unixSeconds: number): Promise<string> {
  const counter = Math.floor(unixSeconds / STEP_SECONDS);
  const msg = new Uint8Array(8);
  new DataView(msg.buffer).setBigUint64(0, BigInt(counter));
  const key = await crypto.subtle.importKey("raw", secret as BufferSource, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, msg));
  const o = mac[31] & 0x0f;
  const value = (((mac[o] & 0x7f) << 24) | (mac[o + 1] << 16) | (mac[o + 2] << 8) | mac[o + 3]) % 1_000_000;
  return String(value).padStart(6, "0");
}

/** Seconds until the digits change */
export const secondsLeft = (unixSeconds: number) => STEP_SECONDS - (Math.floor(unixSeconds) % STEP_SECONDS);

/** What the pub scans: "PTQ1.<code>.<6 digits>" */
export const rotatingQrText = (code: string, digits: string) => `PTQ1.${code}.${digits}`;

export function fromBase64(b64: string): Uint8Array {
  const bin = atob(b64);
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}
