type LinkAuth = {
  verifyOtp: (params: { token_hash: string; type: "recovery" | "invite" }) => PromiseLike<{ data: { session: unknown }; error: unknown }>;
  getUser: () => PromiseLike<{ data: { user: unknown }; error: unknown }>;
};

/** Keep the one-time credentials intact when a mail link lands on another page. */
export function passwordLinkTarget(url: URL): string | null {
  const hash = new URLSearchParams(url.hash.slice(1));
  const type = url.searchParams.get("type") ?? hash.get("type");
  return (type === "recovery" || type === "invite") && url.pathname !== "/reset-password"
    ? `/reset-password${url.search}${url.hash}`
    : null;
}

/** Managed mail can carry a token hash rather than an already established session. */
export async function verifyPasswordLink(auth: LinkAuth, url: URL): Promise<"ready" | "invalid" | "missing"> {
  const hash = new URLSearchParams(url.hash.slice(1));
  const params = url.searchParams;
  if (params.has("error") || params.has("error_code") || hash.has("error") || hash.has("error_code")) return "invalid";
  const tokenHash = params.get("token_hash") ?? hash.get("token_hash");
  const type = params.get("type") ?? hash.get("type");
  if (tokenHash) {
    if (type !== "recovery" && type !== "invite") return "invalid";
    const { data, error } = await auth.verifyOtp({ token_hash: tokenHash, type });
    if (error || !data.session) return "invalid";
  }
  // getUser waits for the SDK's implicit/PKCE initialization and validates with Auth.
  const { data, error } = await auth.getUser();
  if (!error && data.user) return "ready";
  return tokenHash || params.has("code") || hash.has("access_token") ? "invalid" : "missing";
}

// Replacing a temporary password needs the current one. It is kept in memory only
// (never in storage), so right after signing in the person does not retype it.
let loginPassword: string | null = null;
export const rememberLoginPassword = (p: string) => { loginPassword = p; };
export const loginPasswordInMemory = () => loginPassword;
export const forgetLoginPassword = () => { loginPassword = null; };
