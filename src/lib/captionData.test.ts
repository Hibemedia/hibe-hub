// @ts-ignore bun types not installed in app tsconfig
import { describe, expect, it } from "bun:test";
import { ownHashtags, styleExamples } from "../../supabase/functions/_shared/captionData";

const NOW = new Date("2026-12-08T10:00:00Z");
const post = (title: string, views: number, published_at = "2026-11-01T10:00:00Z") => ({ title, views, published_at });

describe("hashtags from the client's own posts", () => {
  it("counts a post synced from several networks once and adds up its views", () => {
    const tags = ownHashtags([post("Nieuwe collectie #vipfashion #laren", 1000), post("Nieuwe collectie #vipfashion #laren", 200), post("Sale #VIPfashion", 300)]);
    expect(tags[0]).toEqual({ tag: "#vipfashion", uses: 2, avgViews: 750 });
  });
  it("reads the hashtags the sync stored with a post", () => {
    const tags = ownHashtags([{ title: "Appeltaart", views: 400, hashtags: ["#amsterdam"] }, { title: "Stamppot", views: 600, hashtags: ["#Amsterdam", "#dutchfood"] }]);
    expect(tags).toEqual([{ tag: "#amsterdam", uses: 2, avgViews: 500 }]);
  });
  it("leaves out a hashtag that was used only once", () => {
    const tags = ownHashtags([post("A #een #twee", 10), post("B #een", 10)]);
    expect(tags.map((t) => t.tag)).toEqual(["#een"]);
  });
});

describe("style examples for the caption", () => {
  it("takes the best viewed captions first, without hashtags", () => {
    const long = (s: string) => `${s} en nog wat tekst om lang genoeg te zijn`;
    const ex = styleExamples([post(long("Laag") + " #a", 10), post(long("Hoog") + " #b", 900), post("kort", 5000)], 2, NOW);
    expect(ex).toEqual([long("Hoog"), long("Laag")]);
  });
  it("uses older posts only when the last year has too few", () => {
    const cap = (n: number) => `Caption nummer ${n} met genoeg tekst erin om mee te tellen`;
    const old = post(cap(0), 99999, "2024-01-01T10:00:00Z");
    expect(styleExamples([old, post(cap(1), 10), post(cap(2), 20)], 2, NOW)).toEqual([cap(2), cap(1)]);
    expect(styleExamples([old, post(cap(1), 10)], 2, NOW)[0]).toBe(cap(0));
  });
});
