import { describe, expect, it } from "vitest";

import { AVATAR_UPLOAD_MAX, avatarBytes, MyProfileUpdate, ownAvatarPath, toMyProfile } from "./account";

const b64 = (bytes: number[]) => Buffer.from(bytes).toString("base64");
const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, ...Array(20).fill(1)];

describe("avatarBytes", () => {
  it("accepts a PNG and a JPEG, with or without a data prefix", () => {
    expect(avatarBytes(b64(PNG))?.type).toBe("image/png");
    expect(avatarBytes(`data:image/png;base64,${b64(PNG)}`)?.ext).toBe("png");
    expect(avatarBytes(b64([0xff, 0xd8, 0xff, ...Array(20).fill(2)]))?.type).toBe("image/jpeg");
  });
  it("refuses anything that is not a picture", () => {
    expect(avatarBytes(b64([0x3c, 0x73, 0x76, 0x67, ...Array(20).fill(3)]))).toBeNull();
    expect(avatarBytes("not base64 !!")).toBeNull();
  });
  it("refuses a picture above the limit", () => {
    expect(avatarBytes(b64([...PNG.slice(0, 8), ...Array(AVATAR_UPLOAD_MAX).fill(0)]))).toBeNull();
  });
});

describe("ownAvatarPath", () => {
  it("only names a file in the person's own folder", () => {
    expect(ownAvatarPath("storage:avatars/u1/avatar-1.png", "u1")).toBe("u1/avatar-1.png");
    expect(ownAvatarPath("storage:avatars/u2/avatar-1.png", "u1")).toBeNull();
    expect(ownAvatarPath("storage:avatars/u1/../u2/a.png", "u1")).toBeNull();
    expect(ownAvatarPath("https://example.com/a.png", "u1")).toBeNull();
    expect(ownAvatarPath(null, "u1")).toBeNull();
  });
});

describe("toMyProfile", () => {
  const row = { email: "lisa@hibe.nl", first_name: null, last_name: null, full_name: "Lisa de Vries", job_title: null, avatar_url: "storage:avatars/u1/a.png" };
  it("splits an old full name and falls back to the role", () => {
    expect(toMyProfile(row, null, "Editor")).toEqual({
      email: "lisa@hibe.nl", firstName: "Lisa", lastName: "de Vries", phone: "", jobTitle: "Editor", avatar: "/api/public/client-thumb?b=avatar&p=u1%2Fa.png",
    });
  });
  it("prefers the job title and shows no photo without one", () => {
    expect(toMyProfile({ ...row, job_title: "Videograaf", avatar_url: null }, "06 12345678", "Editor")).toMatchObject({ jobTitle: "Videograaf", avatar: null, phone: "06 12345678" });
  });
});

describe("MyProfileUpdate", () => {
  it("checks the phone number like the website", () => {
    expect(MyProfileUpdate.safeParse({ firstName: "A", lastName: "B", phone: "06 12345678" }).success).toBe(true);
    expect(MyProfileUpdate.safeParse({ firstName: "A", lastName: "B", phone: "" }).success).toBe(true);
    expect(MyProfileUpdate.safeParse({ firstName: "A", lastName: "B", phone: "bel mij" }).success).toBe(false);
  });
});
