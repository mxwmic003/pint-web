import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

// The taste opt-in stays off on live until Michael approves its privacy wording (30 Dec): only the test builds have it.
// Turning it on for live is a one-line change here, made only after his OK.
describe("taste opt-in", () => {
  it("is on in the test builds only", () => {
    expect(readFileSync("src/config.ts", "utf8")).toMatch(/^export const TASTE_OPT_IN = IS_TEST_PROJECT;$/m);
  });
  it("gates the welcome toggle, the sign-in send, the Me row and the taste page's switch", () => {
    expect(readFileSync("src/pages/WelcomePage.tsx", "utf8")).toMatch(/LIVE_SQL\.aiCore && TASTE_OPT_IN && <LearnToggle/);
    expect(readFileSync("src/lib/aiCore.ts", "utf8")).toMatch(/if \(!TASTE_OPT_IN \|\| get\(PENDING_KEY\)/);
    expect(readFileSync("src/components/AiCore.tsx", "utf8")).toMatch(/if \(!TASTE_OPT_IN && !q\.data\?\.learning\) return null;/);
    expect(readFileSync("src/pages/AiCorePages.tsx", "utf8")).toMatch(/\(TASTE_OPT_IN \|\| profile\?\.learning\) && <Card>/);
  });
});
