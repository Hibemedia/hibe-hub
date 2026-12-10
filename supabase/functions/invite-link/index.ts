import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { z } from "npm:zod@3";
import { tempPassword } from "./tempPassword.ts";

// Shareable invite link per client. 'info' and 'accept' are public: the secret
// token in the link is the proof of invitation. 'create', 'revoke' and 'create_account' need a beheerder.
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

const VALID_DAYS = 14;
const Token = z.string().min(20).max(100);
const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("create"), client_id: z.string().uuid() }),
  z.object({ action: z.literal("revoke"), id: z.string().uuid() }),
  z.object({ action: z.literal("info"), token: Token }),
  z.object({
    action: z.literal("create_account"), client_id: z.string().uuid(),
    email: z.string().trim().toLowerCase().email().max(255),
    full_name: z.string().trim().min(1).max(200),
  }),
  z.object({
    action: z.literal("accept"), token: Token,
    email: z.string().trim().toLowerCase().email().max(255),
    full_name: z.string().trim().min(1).max(200),
    password: z.string().min(8).max(72),
  }),
]);

const newToken = () => {
  const b = crypto.getRandomValues(new Uint8Array(24));
  return btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const parsed = Body.safeParse(await req.json().catch(() => ({})));
    if (!parsed.success) {
      const f = parsed.error.flatten().fieldErrors as Record<string, string[] | undefined>;
      const msg = f.client_id ? "Kies een klant" : f.password ? "Gebruik een wachtwoord van minstens 8 tekens" : f.email ? "Ongeldig e-mailadres" : f.full_name ? "Vul een naam in" : "Ongeldige aanvraag";
      return json({ error: msg }, 400);
    }
    const body = parsed.data;

    if (body.action === "create" || body.action === "revoke" || body.action === "create_account") {
      const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer /, "");
      const { data: u } = await admin.auth.getUser(token);
      if (!u?.user) return json({ error: "Niet ingelogd" }, 401);
      const { data: isBeheerder } = await admin.rpc("is_beheerder", { _user_id: u.user.id });
      if (!isBeheerder) return json({ error: "Alleen beheerders kunnen uitnodigen" }, 403);

      if (body.action === "revoke") {
        const { error } = await admin.from("client_invite_links").update({ revoked_at: new Date().toISOString() }).eq("id", body.id).is("revoked_at", null);
        if (error) return json({ error: error.message }, 400);
        return json({ success: true });
      }
      if (body.action === "create_account") {
        // HIBE makes the account itself: the client comes from a beheerder's choice and the
        // password is generated here, returned once and never stored or mailed.
        const { data: c } = await admin.from("clients").select("name,metricool_blog_id,archived_at").eq("id", body.client_id).maybeSingle();
        if (!c || c.archived_at) return json({ error: "Klant bestaat niet of is gearchiveerd" }, 400);
        const { count: recent } = await admin.from("users").select("id", { count: "exact", head: true }).gte("created_at", new Date(Date.now() - 3600_000).toISOString());
        if ((recent ?? 0) >= 20) return json({ error: "Te veel nieuwe accounts in korte tijd. Probeer het later opnieuw." }, 429);
        const dupMsg = "Er bestaat al een account met dit e-mailadres";
        const { data: existing } = await admin.from("users").select("id").ilike("email", body.email).maybeSingle();
        if (existing) return json({ error: dupMsg }, 409);
        const password = tempPassword();
        const { data: created, error } = await admin.auth.admin.createUser({
          email: body.email, password, email_confirm: true,
          user_metadata: { full_name: body.full_name, client_name: c.name, invite_role: "client", must_change_password: true },
        });
        if (error || !created?.user) {
          const dup = /already|registered|exists/i.test(error?.message ?? "");
          return json({ error: dup ? dupMsg : "Account aanmaken lukte niet" }, dup ? 409 : 400);
        }
        const id = created.user.id;
        const { error: e1 } = await admin.from("users").upsert({ id, email: body.email, full_name: body.full_name, client_id: body.client_id, brandid: c.metricool_blog_id });
        const { error: e2 } = e1 ? { error: null } : await admin.from("user_roles").insert({ user_id: id, role: "client" });
        if (e1 || e2) {
          // Never leave a login behind that is not tied to its client.
          await admin.auth.admin.deleteUser(id);
          console.error("invite-link create_account", e1 ?? e2);
          return json({ error: "Account aanmaken lukte niet" }, 500);
        }
        await admin.from("profiles_settings").upsert({ user_id: id, full_name: body.full_name });
        return json({ success: true, email: body.email, password });
      }
      const { data: c } = await admin.from("clients").select("id").eq("id", body.client_id).maybeSingle();
      if (!c) return json({ error: "Klant bestaat niet" }, 400);
      // One active link per client: a new one replaces the old.
      await admin.from("client_invite_links").update({ revoked_at: new Date().toISOString() }).eq("client_id", body.client_id).is("revoked_at", null);
      const { data: link, error } = await admin.from("client_invite_links").insert({
        client_id: body.client_id, token: newToken(), created_by: u.user.id,
        expires_at: new Date(Date.now() + VALID_DAYS * 86400_000).toISOString(),
      }).select("id,client_id,token,expires_at,revoked_at,max_uses,used_count").single();
      if (error) return json({ error: error.message }, 400);
      return json({ link });
    }

    const { data: link } = await admin.from("client_invite_links")
      .select("client_id,expires_at,revoked_at,max_uses,used_count").eq("token", body.token).maybeSingle();
    const valid = !!link && !link.revoked_at && new Date(link.expires_at) > new Date() && link.used_count < link.max_uses;
    if (!valid) return json({ valid: false, error: "Deze uitnodigingslink is niet meer geldig" }, body.action === "info" ? 200 : 410);
    const { data: client } = await admin.from("clients").select("name,metricool_blog_id,archived_at").eq("id", link.client_id).maybeSingle();
    if (!client || client.archived_at) return json({ valid: false, error: "Deze uitnodigingslink is niet meer geldig" }, body.action === "info" ? 200 : 410);
    if (body.action === "info") return json({ valid: true, client_name: client.name });

    const { count: recent } = await admin.from("users").select("id", { count: "exact", head: true }).gte("created_at", new Date(Date.now() - 3600_000).toISOString());
    if ((recent ?? 0) >= 20) return json({ error: "Te veel aanmeldingen in korte tijd. Probeer het later opnieuw." }, 429);
    const exists = "Er bestaat al een account met dit e-mailadres. Log in of kies 'Wachtwoord vergeten'.";
    const { data: existing } = await admin.from("users").select("id").ilike("email", body.email).maybeSingle();
    if (existing) return json({ error: exists }, 409);

    const { data: clientId } = await admin.rpc("claim_invite_link", { _token: body.token });
    if (!clientId) return json({ error: "Deze uitnodigingslink is niet meer geldig" }, 410);
    const { data: created, error } = await admin.auth.admin.createUser({
      email: body.email, password: body.password, email_confirm: true,
      user_metadata: { full_name: body.full_name, client_name: client.name, invite_role: "client" },
    });
    if (error || !created?.user) {
      await admin.rpc("release_invite_link", { _token: body.token });
      const dup = /already|registered|exists/i.test(error?.message ?? "");
      const weak = /password/i.test(error?.message ?? "");
      return json({ error: dup ? exists : weak ? "Kies een sterker wachtwoord" : "Account aanmaken lukte niet" }, dup ? 409 : 400);
    }
    const id = created.user.id;
    // Role and client come from the link, never from what the visitor sends.
    await admin.from("users").upsert({ id, email: body.email, full_name: body.full_name, client_id: clientId, brandid: client.metricool_blog_id });
    await admin.from("user_roles").insert({ user_id: id, role: "client" });
    await admin.from("profiles_settings").upsert({ user_id: id, full_name: body.full_name });
    return json({ success: true });
  } catch (err) {
    console.error("invite-link", err);
    return json({ error: "Er ging iets mis" }, 500);
  }
});
