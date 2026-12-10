// @ts-ignore bun types not installed in app tsconfig
import { describe, expect, it } from "bun:test";
import { tempPassword } from "../../supabase/functions/invite-link/tempPassword";
import { accountMessage, PORTAL_URL } from "./inviteLink";

describe("tijdelijk wachtwoord", () => {
  it("is lang genoeg, leesbaar gegroepeerd en zonder verwarrende tekens", () => {
    for (let i = 0; i < 200; i++) {
      const p = tempPassword();
      expect(p).toMatch(/^[a-zA-Z2-9]{4}-[a-zA-Z2-9]{4}-[a-zA-Z2-9]{4}$/);
      expect(p).not.toMatch(/[0O1lIio]/);
    }
  });
  it("is elke keer anders", () => {
    expect(new Set(Array.from({ length: 200 }, () => tempPassword())).size).toBe(200);
  });
  it("slaat bytes over die de verdeling scheef maken", () => {
    let call = 0;
    const p = tempPassword((n) => new Uint8Array(n).fill(call++ === 0 ? 255 : 0));
    expect(p).toBe("aaaa-aaaa-aaaa");
  });
});

describe("bericht met inloggegevens", () => {
  it("noemt het portaal, het e-mailadres en het tijdelijke wachtwoord", () => {
    const m = accountMessage("Sanne", "sanne@voorbeeld.nl", "abcd-efgh-jkmn");
    expect(m).toContain(`${PORTAL_URL}/login`);
    expect(m).toContain("sanne@voorbeeld.nl");
    expect(m).toContain("abcd-efgh-jkmn");
    expect(m).toContain("Hoi Sanne");
  });
});
