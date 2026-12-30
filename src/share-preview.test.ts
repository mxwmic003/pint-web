import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";

// The share preview (Michael, 30 Dec): Open Graph + Twitter tags, a 1200×630 image, and the icons a phone uses.
const html = readFileSync("index.html", "utf8");
const meta = (attr: string, name: string) => new RegExp(`<meta ${attr}="${name}" content="([^"]+)"`).exec(html)?.[1];
const pngSize = (f: string) => { const b = readFileSync(f); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };

describe("share preview", () => {
  it("has the Open Graph and Twitter tags, with an absolute https image", () => {
    expect(meta("property", "og:title")).toBe("Pint Trader");
    expect(meta("property", "og:description")).toBe("Find the cheapest pint near you, rate it by pouring, and trade pints for fun.");
    expect(meta("property", "og:image")).toBe("https://mxwmic003.github.io/pint-web/og-image.png");
    expect([meta("property", "og:image:width"), meta("property", "og:image:height")]).toEqual(["1200", "630"]);
    expect(meta("name", "twitter:card")).toBe("summary_large_image");
    expect(meta("name", "twitter:image")).toBe(meta("property", "og:image"));
  });
  it("the share image is 1200×630", () => {
    expect(existsSync("public/og-image.png")).toBe(true);
    expect(pngSize("public/og-image.png")).toEqual([1200, 630]);
  });
  it("favicon (light and dark), Home Screen icon and the manifest's icons are there at their sizes", () => {
    expect(html).toContain('rel="icon" href="icon.svg"');
    expect(html).toContain('rel="icon" href="icon-dark.svg"');
    expect(html).toContain('rel="apple-touch-icon" href="icon-180.png"');
    expect(pngSize("public/icon-180.png")).toEqual([180, 180]);
    const manifest = JSON.parse(readFileSync("public/manifest.webmanifest", "utf8"));
    for (const i of manifest.icons) expect(pngSize(`public/${i.src}`).join("x")).toBe(i.sizes);
    expect(manifest.icons.some((i: { purpose?: string }) => i.purpose === "maskable")).toBe(true);
  });
});
