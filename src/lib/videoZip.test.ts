// @ts-ignore Bun supplies the test runtime in this project.
import { describe, expect, it } from "bun:test";
import { selectedZipVideos, uniqueVideoZipNames } from "./videoZip";

describe("ZIP-download van geselecteerde video's", () => {
  it("neemt precies alle aangevinkte video's op", () => {
    const videos = [{ id: "a" }, { id: "b" }, { id: "c" }];
    expect(selectedZipVideos(videos, new Set(["a", "c"]))).toEqual([{ id: "a" }, { id: "c" }]);
  });

  it("geeft gelijke bestandsnamen een eigen naam zodat geen video wordt overschreven", () => {
    expect(uniqueVideoZipNames([
      { title: "Eerste", file_name: "final.mp4" },
      { title: "Tweede", file_name: "final.mp4" },
      { title: "Derde", file_name: "FINAL.MP4" },
    ])).toEqual(["final.mp4", "final (2).mp4", "FINAL (3).MP4"]);
  });
});
