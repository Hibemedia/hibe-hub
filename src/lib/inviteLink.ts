/** Where clients open their invitation; always the live portal, also when made from a preview. */
export const PORTAL_URL = "https://hibespace.com";

export interface InviteLink { id: string; client_id: string; token: string; expires_at: string; revoked_at: string | null; max_uses: number; used_count: number }

export const inviteUrl = (token: string) => `${PORTAL_URL}/uitnodiging/${token}`;

/** A link works until it is revoked, expired or used up. */
export function inviteLinkActive(l: Pick<InviteLink, "expires_at" | "revoked_at" | "max_uses" | "used_count">, now = new Date()) {
  return !l.revoked_at && new Date(l.expires_at) > now && l.used_count < l.max_uses;
}

/** Text HIBE forwards after making an account by hand; the password is shown once, so it lives only here. */
export function accountMessage(fullName: string, email: string, password: string) {
  const first = fullName.trim().split(/\s+/)[0];
  return [
    `Hoi ${first}, je account voor HIBE Hub staat klaar.`,
    "",
    `Inloggen: ${PORTAL_URL}/login`,
    `E-mailadres: ${email}`,
    `Tijdelijk wachtwoord: ${password}`,
    "",
    "Na het inloggen kies je meteen je eigen wachtwoord.",
  ].join("\n");
}
