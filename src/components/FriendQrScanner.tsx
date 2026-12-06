import { useEffect, useRef, useState } from "react";
import { friendCodeFrom, readQr, readQrFromFile } from "../lib/qrScan";

// Scan a friend's QR code (Friends > My friend code on their phone): the live camera, or a photo of the code if the
// camera can't be opened. Read on this device; the picture is never sent or kept.
export function FriendQrScanner({ onCode }: { onCode: (code: string) => void }) {
  const [scanning, setScanning] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const video = useRef<HTMLVideoElement>(null);
  const latest = useRef(onCode); // the newest callback, without restarting the camera when the page redraws
  latest.current = onCode;

  useEffect(() => {
    if (!scanning) return;
    let stream: MediaStream | null = null;
    let timer = 0;
    let stopped = false;
    const canvas = document.createElement("canvas");
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
        if (stopped) { stream.getTracks().forEach((t) => t.stop()); return; }
        const v = video.current!;
        v.srcObject = stream;
        await v.play();
        timer = window.setInterval(() => {
          if (v.readyState < 2) return;
          const text = readQr(v, v.videoWidth, v.videoHeight, canvas);
          if (!text) return;
          const code = friendCodeFrom(text);
          if (code) { setScanning(false); latest.current(code); } else setMessage("That's not a Pint Trader friend code.");
        }, 250);
      } catch {
        setMessage("The camera couldn't be opened. Allow it for this site, or take a photo of the code instead.");
        setScanning(false);
      }
    })();
    return () => { stopped = true; window.clearInterval(timer); stream?.getTracks().forEach((t) => t.stop()); };
  }, [scanning]);

  async function photo(file: File | undefined) {
    if (!file) return;
    setMessage(null);
    try {
      const code = friendCodeFrom(await readQrFromFile(file));
      if (code) onCode(code); else setMessage("No Pint Trader friend code found in that photo. Try again, closer and in focus.");
    } catch { setMessage("Couldn't read that photo."); }
  }

  return (
    <div className="stack-s">
      {scanning ? (
        <>
          <video ref={video} className="qr-video" muted playsInline aria-label="Camera" />
          <button type="button" className="secondary" onClick={() => setScanning(false)}>Stop scanning</button>
        </>
      ) : (
        <div className="button-row start">
          {"mediaDevices" in navigator && <button type="button" className="button small" onClick={() => { setMessage(null); setScanning(true); }}>📷 Scan their QR code</button>}
          <label className="button secondary-button small">🖼 Photo of the code
            <input type="file" accept="image/*" capture="environment" className="visually-hidden" aria-label="Photo of a friend code"
              onChange={(e) => { photo(e.target.files?.[0]); e.target.value = ""; }} />
          </label>
        </div>
      )}
      {message && <p className="muted small" role="status">{message}</p>}
      <p className="muted tiny">The QR is read on this device: the picture is never sent or kept.</p>
    </div>
  );
}
