// @ts-ignore bun types not installed in app tsconfig
import { describe, expect, test } from "bun:test";
import { createFileCache, resolveThumbs } from "./privateMedia";

const blob = () => new Blob(["x"]);

describe("private file cache", () => {
  test("loads a file once and reuses the local URL", async () => {
    let loads = 0;
    const c = createFileCache(async () => { loads++; return blob(); }, () => "blob:1", () => {});
    expect(await Promise.all([c.url("thumbnails", "a/1.jpg"), c.url("thumbnails", "a/1.jpg")])).toEqual(["blob:1", "blob:1"]);
    expect(loads).toBe(1);
  });
  test("a refused file is not remembered", async () => {
    let allowed = false;
    const c = createFileCache(async () => (allowed ? blob() : null), () => "blob:ok", () => {});
    expect(await c.url("library", "f.pdf")).toBeNull();
    await Promise.resolve();
    allowed = true;
    expect(await c.url("library", "f.pdf")).toBe("blob:ok");
  });
  test("clear revokes every local URL", async () => {
    const revoked: string[] = [];
    let n = 0;
    const c = createFileCache(async () => blob(), () => `blob:${++n}`, (u) => revoked.push(u));
    await c.url("avatars", "a"); await c.url("avatars", "b");
    c.clear();
    await Promise.resolve(); await Promise.resolve();
    expect(revoked.sort()).toEqual(["blob:1", "blob:2"]);
    expect(c.size()).toBe(0);
  });
  test("resolveThumbs swaps stored references and leaves external links alone", async () => {
    const same = { thumbnail_url: "storage:thumbnails/c/1.jpg" };
    const rows = [same, same, { thumbnail_url: "https://x/y.jpg" }, { thumbnail_url: "storage:thumbnails/c/gone.jpg" }, null];
    await resolveThumbs(rows, async (_b, p) => (p === "c/1.jpg" ? "blob:1" : null));
    expect(rows.map((r) => r?.thumbnail_url)).toEqual(["blob:1", "blob:1", "https://x/y.jpg", null, undefined]);
  });
});
