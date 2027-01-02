import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

// The taste opt-in: held off on live from 30 Dec until Michael's final wording (1 Jan 2027) and the live privacy page;
// on everywhere since 2 Jan, with that wording word for word.
describe("taste opt-in", () => {
  it("is on, with Michael's final wording and nothing about sending the pubs you look at", async () => {
    expect(readFileSync("src/config.ts", "utf8")).toMatch(/^export const TASTE_OPT_IN = true;/m);
    const { LEARN_LABEL, LEARN_TEXT } = await import("./lib/aiCore");
    expect(LEARN_LABEL).toBe("Let Pint Trader learn what you like");
    expect(LEARN_TEXT).toContain("The pubs you look at only shape suggestions on this device and aren't sent to us.");
    expect(LEARN_TEXT).toMatch(/it's deleted straight away \(backups are cleared within 14 days\)\.$/);
  });
  it("gates the welcome toggle, the sign-in send, the Me row and the taste page's switch", () => {
    expect(readFileSync("src/pages/WelcomePage.tsx", "utf8")).toMatch(/LIVE_SQL\.aiCore && TASTE_OPT_IN && <LearnToggle/);
    expect(readFileSync("src/lib/aiCore.ts", "utf8")).toMatch(/if \(!TASTE_OPT_IN \|\| get\(PENDING_KEY\)/);
    expect(readFileSync("src/components/AiCore.tsx", "utf8")).toMatch(/if \(!TASTE_OPT_IN && !q\.data\?\.learning\) return null;/);
    expect(readFileSync("src/pages/AiCorePages.tsx", "utf8")).toMatch(/\(TASTE_OPT_IN \|\| profile\?\.learning\) && <Card>/);
  });
});
