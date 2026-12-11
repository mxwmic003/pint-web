// The ONE way a pint-web script may write to the LIVE project (Michael, 11 Dec, after tidy_pub_areas.py wrote to live by
// mistake). Without --live a script only shows what it would do (a dry run). With --live it asks "Type LIVE to
// continue" and stops unless the answer is exactly LIVE. With no keyboard to ask (a pipe, CI) it refuses.
// Today no pint-web script writes to live; src/live-writes.test.ts fails the build if one does without this guard.
import { createInterface } from "node:readline/promises";

/** "dry-run" or "live"; throws (so the script stops before writing) when live isn't confirmed */
export async function liveGuard({ argv = process.argv.slice(2), ask = askOnKeyboard, interactive = process.stdin.isTTY } = {}) {
  if (!argv.includes("--live")) {
    console.log("DRY RUN: nothing is written. Add --live to write to the live project.");
    return "dry-run";
  }
  if (!interactive) throw new Error("Refusing: --live needs someone at the keyboard to type LIVE.");
  const answer = await ask("This writes to the LIVE project. Type LIVE to continue: ");
  if (answer.trim() !== "LIVE") throw new Error("Stopped: you didn't type LIVE. Nothing was written.");
  return "live";
}

async function askOnKeyboard(question) {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  try { return await rl.question(question); } finally { rl.close(); }
}
