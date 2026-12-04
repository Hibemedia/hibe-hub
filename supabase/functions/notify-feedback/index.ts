import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { z } from "npm:zod@3";
import { EmailAPIError } from "npm:@lovable.dev/email-js@0.8.0";
import { sendTemplateEmail } from "../_shared/transactional-email-templates/send-email.ts";

const SITE = "https://hibespace.com";
const json = (b: unknown, s = 200) =>
  new Response(JSON.stringify(b), { status: s, headers: { ...corsHeaders, "Content-Type": "application/json" } });

const Body = z.object({ item_id: z.string().uuid() });

/**
 * Called by the video_items database trigger when a video moves to "feedback".
 * No user session exists there, so a shared secret guards this endpoint.
 */
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const secret = Deno.env.get("NOTIFY_FEEDBACK_SECRET");
    if (!secret || req.headers.get("x-notify-secret") !== secret) {
      return json({ error: "Niet toegestaan" }, 401);
    }
    const p = Body.safeParse(await req.json().catch(() => ({})));
    if (!p.success) return json({ error: "Ongeldig verzoek" }, 400);
    const { item_id } = p.data;

    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: item } = await admin
      .from("video_items")
      .select("id, title, status, editor_id, client_id, current_version")
      .eq("id", item_id)
      .maybeSingle();
    if (!item || item.status !== "feedback") return json({ sent: false, reason: "geen_ontvanger" });

    // The open feedback tasks name who has to act (editor for edit comments, CapCut person for subtitle comments);
    // without comments there are no tasks and the feedback editor is told, as before.
    const { data: tasks } = await admin.from("tasks").select("assignee_id").eq("video_item_id", item_id).is("done_at", null);
    const ids = [...new Set((tasks ?? []).map((t) => t.assignee_id as string))];
    if (!ids.length && item.editor_id) ids.push(item.editor_id);
    if (!ids.length) return json({ sent: false, reason: "geen_ontvanger" });

    const { data: people } = await admin.from("users").select("id, email, full_name, first_name").in("id", ids);
    const recipients = (people ?? []).filter((u) => u.email);
    if (!recipients.length) return json({ sent: false, reason: "geen_adres" });

    const clientName = item.client_id
      ? (await admin.from("clients").select("name").eq("id", item.client_id).maybeSingle()).data?.name ?? null
      : null;

    const results = [];
    for (const person of recipients) {
      try {
        results.push(await sendTemplateEmail("feedback-ontvangen", person.email, {
          templateData: {
            name: person.first_name || person.full_name?.split(" ")[0] || "",
            videoTitle: item.title ?? null,
            clientName,
            feedbackUrl: `${SITE}/hibe/videos/${item_id}`,
          },
          // Same video + same version + same person = same mail, however often the status flips.
          idempotencyKey: `feedback-ontvangen-${item_id}-v${item.current_version ?? 0}-${person.id}`,
        }));
      } catch (e) {
        console.error("feedback-ontvangen mail:", e);
        results.push({ sent: false, reason: e instanceof EmailAPIError ? e.code : "mail_mislukt" });
      }
    }
    return json({ sent: results.some((r: any) => r?.sent !== false), results });
  } catch (e) {
    console.error(e);
    return json({ error: "Melding versturen mislukt" }, 500);
  }
});
