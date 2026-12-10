// @ts-ignore project tests run with Bun
import { describe, expect, it } from "bun:test";
import { passwordLinkTarget, verifyPasswordLink } from "./passwordRecovery";

const url = (path: string) => new URL(path, "https://hibespace.com");
const auth = (valid = true) => ({
  verifyOtp: async (_params: { token_hash: string; type: "recovery" | "invite" }) => ({ data: { session: valid ? {} : null }, error: valid ? null : new Error("expired") }),
  getUser: async () => ({ data: { user: valid ? { id: "test" } : null }, error: valid ? null : new Error("no session") }),
});

describe("password mail links", () => {
  it("opens the password page from the root without dropping the token", () => {
    expect(passwordLinkTarget(url("/?token_hash=test&type=recovery"))).toBe("/reset-password?token_hash=test&type=recovery");
  });
  it("preserves implicit credentials and also handles account invitations", () => {
    expect(passwordLinkTarget(url("/login#access_token=test&type=recovery"))).toBe("/reset-password#access_token=test&type=recovery");
    expect(passwordLinkTarget(url("/?token_hash=test&type=invite"))).toBe("/reset-password?token_hash=test&type=invite");
    expect(passwordLinkTarget(url("/login"))).toBeNull();
    expect(passwordLinkTarget(url("/reset-password?token_hash=test&type=recovery"))).toBeNull();
  });
  it("verifies a recovery token before allowing a password", async () => {
    const calls: unknown[] = [];
    const client = auth();
    client.verifyOtp = async (params) => { calls.push(params); return { data: { session: {} }, error: null }; };
    expect(await verifyPasswordLink(client, url("/reset-password?token_hash=test&type=recovery"))).toBe("ready");
    expect(calls).toEqual([{ token_hash: "test", type: "recovery" }]);
  });
  it("rejects an expired token even if another account is already signed in", async () => {
    expect(await verifyPasswordLink({ ...auth(), verifyOtp: auth(false).verifyOtp }, url("/reset-password?token_hash=test&type=recovery"))).toBe("invalid");
  });
  it("accepts verified legacy sessions but not missing or rejected links", async () => {
    expect(await verifyPasswordLink(auth(), url("/reset-password#access_token=test&type=recovery"))).toBe("ready");
    expect(await verifyPasswordLink(auth(false), url("/reset-password"))).toBe("missing");
    expect(await verifyPasswordLink(auth(), url("/reset-password#error=access_denied&error_code=otp_expired"))).toBe("invalid");
    expect(await verifyPasswordLink(auth(false), url("/reset-password?code=test"))).toBe("invalid");
  });
  it("verifies invitations but never treats a different action as recovery", async () => {
    expect(await verifyPasswordLink(auth(), url("/reset-password?token_hash=test&type=invite"))).toBe("ready");
    expect(await verifyPasswordLink(auth(), url("/reset-password?token_hash=test&type=signup"))).toBe("invalid");
  });
});