import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import type { ShareCardContent } from "../lib/stats";

// Shareable stat cards (the app's ShareCards.swift): 1080 × 1350, the shape Instagram and WhatsApp like, in the app's
// racing-green and brass colours, drawn here in the browser (nothing is uploaded) and shared as a real picture.

const W = 1080, H = 1350, PAD = 72;
const C = { hero: "#1E4A37", text: "#F4EDE1", muted: "#CFE0D6", accent: "#C9A54A" };
const SANS = "-apple-system, 'Helvetica Neue', Arial, sans-serif";
const SERIF = "Georgia, 'Times New Roman', serif";

/** Wrap text to a width; returns the lines */
function wrap(ctx: CanvasRenderingContext2D, text: string, width: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (ctx.measureText(next).width > width && line) { lines.push(line); line = w; } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

/** Draw a card as a PNG */
export async function drawShareCard(c: ShareCardContent, date = new Date()): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = C.hero; ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = "top";

  ctx.fillStyle = C.accent; ctx.font = `800 36px ${SANS}`;
  ctx.fillText("P I N T   S T A T S", PAD, PAD);
  ctx.font = `64px ${SANS}`; ctx.textAlign = "right"; ctx.fillText("🍺", W - PAD, PAD - 12); ctx.textAlign = "left";

  let y = PAD + 150;
  ctx.fillStyle = C.muted; ctx.font = `700 36px ${SANS}`;
  ctx.fillText(c.kicker.split("").join(String.fromCharCode(8202)), PAD, y); y += 60;
  ctx.fillStyle = C.text;
  const big = c.headline.length > 9 ? 100 : 156;
  ctx.font = `700 ${big}px ui-monospace, Menlo, monospace`;
  for (const l of wrap(ctx, c.headline, W - 2 * PAD).slice(0, 2)) { ctx.fillText(l, PAD, y); y += big * 1.05; }
  ctx.font = `600 50px ${SERIF}`;
  for (const l of wrap(ctx, c.caption, W - 2 * PAD).slice(0, 3)) { ctx.fillText(l, PAD, y + 8); y += 62; }

  const rows = (c.rows ?? []).slice(0, 5);
  if (rows.length) {
    y += 40;
    const boxH = rows.length * 60 + 48;
    ctx.fillStyle = "rgba(244,237,225,0.08)";
    ctx.beginPath(); ctx.roundRect(PAD, y, W - 2 * PAD, boxH, 36); ctx.fill();
    ctx.fillStyle = C.text;
    let ry = y + 30;
    for (const [left, right] of rows) {
      ctx.font = `600 42px ${SANS}`;
      const r = right;
      ctx.font = `700 42px ui-monospace, Menlo, monospace`;
      const rw = ctx.measureText(r).width;
      ctx.fillText(r, W - PAD - 36 - rw, ry);
      ctx.font = `600 42px ${SANS}`;
      let l = left;
      while (ctx.measureText(l).width > W - 2 * PAD - 108 - rw && l.length > 3) l = l.slice(0, -2) + "…";
      ctx.fillText(l, PAD + 36, ry);
      ry += 60;
    }
  }

  let fy = H - PAD - 40;
  ctx.fillStyle = C.text; ctx.font = `700 33px ${SANS}`; ctx.fillText("Pint Trader · the pint market", PAD, fy);
  fy -= 48;
  ctx.fillStyle = C.muted; ctx.font = `33px ${SANS}`;
  ctx.fillText(`${c.basedOn} · ${date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}`, PAD, fy);
  if (c.isPractice) { fy -= 48; ctx.fillStyle = C.accent; ctx.font = `600 33px ${SANS}`; ctx.fillText("Practice market · Pint Credits, not real money", PAD, fy); }

  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Couldn't draw the card"))), "image/png"));
}

/** The small share button on each card; opens the card with Share and Save */
export function ShareButton({ content, label, "data-testid": testid }: { content: ShareCardContent; label?: string; "data-testid"?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      {label
        ? <button type="button" className="primary" data-testid={testid} onClick={() => setOpen(true)}>{label}</button>
        : <button type="button" className="share-btn" aria-label="Share this stat" data-testid={testid} onClick={() => setOpen(true)}>⤴︎</button>}
      {open && <ShareSheet content={content} onClose={() => setOpen(false)} />}
    </>
  );
}

function ShareSheet({ content, onClose }: { content: ShareCardContent; onClose: () => void }) {
  const [blob, setBlob] = useState<Blob | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  useEffect(() => {
    let u: string | null = null;
    drawShareCard(content).then((b) => { setBlob(b); u = URL.createObjectURL(b); setUrl(u); }).catch(() => setMessage("Couldn't draw the card."));
    return () => { if (u) URL.revokeObjectURL(u); };
  }, [content]);
  const file = blob ? new File([blob], "pint-stats.png", { type: "image/png" }) : null;
  const canShareFile = !!file && typeof navigator.canShare === "function" && navigator.canShare({ files: [file] });

  return createPortal(
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet share-sheet" role="dialog" aria-label="Share this stat" onClick={(e) => e.stopPropagation()}>
        <div className="row-between"><h2>Share</h2><button className="link" onClick={onClose}>Done</button></div>
        {url ? <img className="share-preview" src={url} alt={`${content.kicker}: ${content.headline}. ${content.caption}`} /> : <p className="muted">Drawing the card…</p>}
        {canShareFile && (
          <button className="primary" onClick={async () => {
            try { await navigator.share({ files: [file!], title: "Pint Stats" }); } catch { /* closed */ }
          }}>Share image</button>
        )}
        {url && <a className="button secondary-button" href={url} download="pint-stats.png">Save image</a>}
        {message && <p className="error">{message}</p>}
      </div>
    </div>
  , document.body);
}
