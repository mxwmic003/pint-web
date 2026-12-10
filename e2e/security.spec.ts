import { test, expect, devices } from "@playwright/test";
import { accounts, personOnIPhone, testValue } from "./helpers";
import { testKey, testUrl } from "./env";

// Session 16, the security re-check, signed in on the TEST project (a copy of live's structure and rules):
// A can only see and change A's own rows in every table that holds an account id; nobody else gets A's pint codes;
// and the browser never sends your location (only fixed grid cells or the pub you chose).

type Who = "A" | "B";
const tokens: Partial<Record<Who, { token: string; id: string }>> = {};
async function signedIn(who: Who) {
  if (!tokens[who]) {
    const r = await fetch(`${testUrl}/auth/v1/token?grant_type=password`, {
      method: "POST", headers: { apikey: testKey, "Content-Type": "application/json" },
      body: JSON.stringify({ email: accounts[who].email, password: accounts[who].password }),
    });
    expect(r.ok, `sign in ${who}`).toBe(true);
    const j = await r.json();
    tokens[who] = { token: j.access_token, id: j.user.id };
  }
  return tokens[who]!;
}
const rest = (path: string, token: string | null, init: RequestInit = {}) =>
  fetch(`${testUrl}/rest/v1/${path}`, { ...init, headers: { apikey: testKey, Authorization: `Bearer ${token ?? testKey}`, "Content-Type": "application/json", Prefer: "return=representation", ...(init.headers ?? {}) } });

/** Every column in the public schema that points at an account (a foreign key to auth.users) */
function accountColumns(): { table: string; column: string }[] {
  const out = testValue(`select c.conrelid::regclass::text || '|' || a.attname from pg_constraint c
    join pg_attribute a on a.attrelid = c.conrelid and a.attnum = any(c.conkey)
    where c.contype = 'f' and c.confrelid = 'auth.users'::regclass and c.connamespace = 'public'::regnamespace order by 1`);
  return out.split("\n").filter(Boolean).map((l) => { const [t, column] = l.split("|"); return { table: t.replace(/^public\./, ""), column }; });
}

test("A sees only A's own account id in every table, and can't change or delete B's rows", async () => {
  test.setTimeout(120_000);   // one request per table with an account column, and the list grows with each SQL file (45 s was too tight by 10 Dec)
  const a = await signedIn("A"), b = await signedIn("B");
  const cols = accountColumns();
  expect(cols.length).toBeGreaterThan(20);
  const leaks: string[] = [], changed: string[] = [];
  for (const { table, column } of cols) {
    const r = await rest(`${table}?select=${column}&${column}=not.is.null&limit=1000`, a.token);
    if (r.ok) {
      const rows = (await r.json()) as Record<string, string>[];
      const others = rows.filter((x) => x[column] !== a.id);
      if (others.length) leaks.push(`${table}.${column}: ${others.length} rows of other people`);
    }
    for (const method of ["PATCH", "DELETE"] as const) {
      const w = await rest(`${table}?${column}=eq.${b.id}`, a.token, { method, body: method === "PATCH" ? JSON.stringify({ [column]: b.id }) : undefined });
      const body = await w.text();
      if (w.ok && body.trim() !== "[]" && body.trim() !== "") changed.push(`${method} ${table}.${column}: ${body.slice(0, 80)}`);
    }
  }
  expect(leaks).toEqual([]);
  expect(changed).toEqual([]);
});

test("A's pint codes: never to B, never to a visitor, and the list never asks", async () => {
  const b = await signedIn("B");
  const id = testValue("select v.id from vouchers v join auth.users u on u.id = v.user_id where u.email = :'e' and v.status = 'active' limit 1", { e: accounts.A.email });
  expect(id).toMatch(/^[0-9a-f-]{36}$/);
  const asB = await rest(`vouchers?select=code&id=eq.${id}`, b.token);
  expect(await asB.text()).toBe("[]");
  const visitor = await rest(`vouchers?select=code&id=eq.${id}`, null);
  expect(visitor.status === 401 || (await visitor.text()) === "[]").toBe(true);
});

test("a visitor can't call instrument_for_drink (23a)", async () => {
  const r = await rest("rpc/instrument_for_drink", null, { method: "POST", body: JSON.stringify({ p_drink_id: -1 }) });
  expect([401, 403, 404]).toContain(r.status);
});

test("your location never leaves the browser: Near me, check-in, Best rated, the Map", async ({ browser }) => {
  const at = { latitude: 51.50735, longitude: -0.1279 };
  const { context, page } = await personOnIPhone(browser, "B", { geolocation: at, permissions: ["geolocation"] });
  const sent: string[] = [];
  page.on("request", (r) => sent.push(decodeURIComponent(r.url()) + " " + (r.postData() ?? "")));

  await page.goto("#/prices");
  await page.getByRole("button", { name: "📍 Near me" }).click();
  await expect(page.getByRole("button", { name: "📍 Near me ✓" })).toBeVisible();
  await expect(page.getByRole("link", { name: /The Scout's Rest \(test\)/ })).toBeVisible();

  await page.goto("#/prices/best");
  await page.getByRole("button", { name: "📍 Near me" }).click();
  await expect(page.getByRole("heading", { name: /^Best pubs in / })).toBeVisible();

  await page.goto("#/map");
  await page.getByRole("button", { name: /Find me/ }).click();
  await expect(page.locator(".map-me")).toBeVisible({ timeout: 15_000 });
  await page.waitForTimeout(2000);

  expect(sent.length).toBeGreaterThan(5);
  for (const s of sent) expect(s, s.slice(0, 160)).not.toMatch(/51\.507|0\.1279|0\.127[0-9]/);
  await context.close();
});

test.use({ ...devices["iPhone 15"] });
