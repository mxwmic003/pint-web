/** Copies text, and works on iPhone Safari: the copy starts straight away inside the tap (Safari refuses a copy that
 *  comes after something else was awaited, such as the share sheet). If the clipboard isn't available, an old-style
 *  copy from a hidden text box. Answers whether it worked. */
export function copyText(text: string): Promise<boolean> {
  const fallback = () => {
    const box = Object.assign(document.createElement("textarea"), { value: text, readOnly: true });
    box.style.cssText = "position:fixed;top:0;left:0;opacity:0;font-size:16px";   // 16px: no zoom on iPhone
    document.body.append(box);
    box.select(); box.setSelectionRange(0, text.length);
    let ok = false;
    try { ok = document.execCommand("copy"); } catch { /* not allowed */ }
    box.remove();
    return ok;
  };
  if (!navigator.clipboard?.writeText) return Promise.resolve(fallback());
  return navigator.clipboard.writeText(text).then(() => true, () => fallback());
}
