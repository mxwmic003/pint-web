import jsQR from "jsqr";
import { FRIEND_CODE_QR_PREFIX } from "./friends";

// Reading a friend's QR code in the browser (the app scans it with the camera). Everything happens on this device:
// the camera picture is never sent or kept; only the friend code inside the QR is used.

/** The friend code inside a scanned QR's text, or null if it isn't a Pint Trader friend code */
export function friendCodeFrom(text: string | null | undefined): string | null {
  if (!text || !text.startsWith(FRIEND_CODE_QR_PREFIX)) return null;
  const code = text.slice(FRIEND_CODE_QR_PREFIX.length).trim();
  return /^[A-Za-z0-9-]{6,40}$/.test(code) ? code : null;
}

/** Find a QR code in a picture (a camera frame or a photo) */
export function readQr(source: CanvasImageSource, width: number, height: number, canvas = document.createElement("canvas")): string | null {
  const scale = Math.min(1, 800 / Math.max(width, height));
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  return jsQR(img.data, img.width, img.height, { inversionAttempts: "attemptBoth" })?.data ?? null;
}

/** Find a QR code in a photo file */
export async function readQrFromFile(file: Blob): Promise<string | null> {
  const bitmap = await createImageBitmap(file);
  try { return readQr(bitmap, bitmap.width, bitmap.height); } finally { bitmap.close(); }
}
