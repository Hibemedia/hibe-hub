import { expect, test } from "bun:test";

import { ideaLink, ideaText } from "./idea";

test("a link without https gets it, anything that is no web address is refused", () => {
  expect(ideaLink("hibemedia.com/werk")).toBe("https://hibemedia.com/werk");
  expect(ideaLink(" https://www.instagram.com/p/abc/ ")).toBe("https://www.instagram.com/p/abc/");
  expect(ideaLink("")).toBeNull();
  expect(ideaLink("javascript:alert(1)")).toBeNull();
  expect(ideaLink("zomaar een zin")).toBeNull();
  expect(ideaLink("localhost")).toBeNull();
});

test("an idea reads as an idea in the chat, with the link on its own line", () => {
  expect(ideaText("Video over de nieuwe collectie", "https://voorbeeld.nl/")).toBe("Idee: Video over de nieuwe collectie\nhttps://voorbeeld.nl/");
  expect(ideaText("  ", null)).toBe("Idee");
});
