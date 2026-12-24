import { beforeEach, describe, expect, it, vi } from "vitest";
import { dismissToast, dismissToastKey, resetToasts, toast, TOAST_MAX } from "./toast";
describe("toast stack", () => {
  beforeEach(() => resetToasts());

  it("the same key replaces, without closing the old one", async () => {
    const closed = vi.fn();
    const mod = await import("./toast");
    toast({ key: "pour", text: "Saved 7/10", onClose: closed });
    toast({ key: "pour", text: "Saved 8/10", onClose: closed });
    const live = snapshot(mod);
    expect(live.map((t) => t.text)).toEqual(["Saved 8/10"]);
    expect(closed).not.toHaveBeenCalled();
  });

  it("at most 3: the oldest starts going", async () => {
    const mod = await import("./toast");
    for (let i = 1; i <= TOAST_MAX + 1; i++) toast(`T${i}`);
    expect(snapshot(mod).filter((t) => !t.leaving).map((t) => t.text)).toEqual(["T2", "T3", "T4"]);
  });

  it("dismissing calls onClose once; by key too", async () => {
    const mod = await import("./toast");
    const closed = vi.fn();
    const id = toast({ text: "Copied", onClose: closed });
    dismissToast(id); dismissToast(id);
    expect(closed).toHaveBeenCalledTimes(1);
    const c2 = vi.fn();
    toast({ key: "pour", text: "Saved 7/10", onClose: c2 });
    dismissToastKey("pour");
    expect(c2).toHaveBeenCalledTimes(1);
    expect(snapshot(mod).every((t) => t.leaving)).toBe(true);
  });

  it("screen readers hear said, the text, or nothing new with said: null", async () => {
    const mod = await import("./toast");
    toast({ text: "Saved 7/10", said: "Saved, 7 out of 10" });
    expect(saidNow(mod).replace(/​/g, "")).toBe("Saved, 7 out of 10");
    toast("Copied");
    expect(saidNow(mod).replace(/​/g, "")).toBe("Copied");
    const before = saidNow(mod);
    toast({ text: "Saved 8/10", said: null });
    expect(saidNow(mod)).toBe(before);
    toast("Copied"); const once = saidNow(mod);
    toast("Copied");
    expect(saidNow(mod)).not.toBe(once);   // the same words again still change the live region, so they're heard
  });
});

type Mod = typeof import("./toast");
function snapshot(mod: Mod) { return mod.__peek().toasts; }
function saidNow(mod: Mod) { return mod.__peek().said; }
