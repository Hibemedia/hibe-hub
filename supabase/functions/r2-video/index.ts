import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { createClient } from "npm:@supabase/supabase-js@2";
import { AwsClient } from "npm:aws4fetch@1.0.20";
import { z } from "npm:zod@3";

// Videos live in Cloudflare R2; the browser uploads/streams directly via presigned URLs.
// Small parts: a dropped connection only costs one 16 MB retry, not 64 MB. Older uploads keep 64 MB.
const PART = 16 * 1024 * 1024;
const LEGACY_PART = 64 * 1024 * 1024;
const MAX = 5 * 1024 * 1024 * 1024;
const uuid = z.string().uuid();
const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("create"), item_id: uuid.optional(), client_id: uuid.optional(), title: z.string().trim().min(1).max(300).optional(), file_name: z.string().min(1).max(300), size: z.number().int().positive().max(MAX), mime: z.string().max(100).optional(), uploader_id: uuid.optional() }),
  z.object({ action: z.literal("sign_parts"), version_id: uuid }),
  z.object({ action: z.literal("complete"), version_id: uuid, target_status: z.enum(["internal_review","feedback","approved_internal","ready_for_client","client_review","approved_client","scheduled","archived"]).optional(), parts: z.array(z.object({ PartNumber: z.number().int().min(1).max(10000), ETag: z.string().max(200) })).min(1).max(10000) }),
  z.object({ action: z.literal("abort"), version_id: uuid }),
  z.object({ action: z.literal("play_url"), version_id: uuid, download: z.boolean().optional() }),
  z.object({ action: z.literal("delete_item"), item_id: uuid }),
  // Lighter copy of a large video for the AI-check: the browser makes it and uploads it here.
  z.object({ action: z.literal("ai_copy_put"), version_id: uuid }),
  z.object({ action: z.literal("ai_copy_url"), version_id: uuid }),
]);
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...corsHeaders, "Content-Type": "application/json" } });

function r2() {
  const acc = Deno.env.get("R2_ACCOUNT_ID"), id = Deno.env.get("R2_ACCESS_KEY_ID"), sec = Deno.env.get("R2_SECRET_ACCESS_KEY"), bucket = Deno.env.get("R2_BUCKET");
  if (!acc || !id || !sec || !bucket) throw new Error("Videoopslag is nog niet ingesteld (R2-sleutels ontbreken)");
  return { aws: new AwsClient({ accessKeyId: id, secretAccessKey: sec, service: "s3", region: "auto" }), base: `https://${acc}.r2.cloudflarestorage.com/${bucket}` };
}
const aiCopyKey = (versionId: string) => `ai-copies/${versionId}.mp4`;
const enc = (k: string) => k.split("/").map(encodeURIComponent).join("/");
async function presign(method: string, key: string, params: Record<string, string> = {}, expires = 21600) {
  const { aws, base } = r2();
  const u = new URL(`${base}/${enc(key)}`);
  for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v);
  u.searchParams.set("X-Amz-Expires", String(expires));
  const s = await aws.sign(new Request(u, { method }), { aws: { signQuery: true } });
  return s.url;
}
async function call(method: string, key: string, query = "", body?: string, allowMissing = false) {
  const { aws, base } = r2();
  const res = await aws.fetch(`${base}/${enc(key)}${query}`, { method, body });
  const text = await res.text();
  if (!res.ok && !(allowMissing && res.status === 404 && /NoSuchKey|NoSuchUpload/.test(text))) throw new Error(`Opslag gaf fout ${res.status}: ${text.slice(0, 300)}`);
  return text;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const auth = req.headers.get("Authorization") ?? "";
    const user = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } } });
    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: u } = await user.auth.getUser(auth.replace("Bearer ", ""));
    if (!u.user) return json({ error: "Niet ingelogd" }, 401);
    const p = Body.safeParse(await req.json());
    if (!p.success) return json({ error: p.error.flatten() }, 400);
    const b = p.data;

    if (b.action === "play_url") {
      // RLS decides visibility: clients only see ready versions of their own client-visible items.
      const { data: v } = await user.from("video_versions").select("r2_key,upload_status,file_name").eq("id", b.version_id).maybeSingle();
      if (!v || v.upload_status !== "ready") return json({ error: "Video niet gevonden" }, 404);
      const params: Record<string, string> = b.download ? { "response-content-disposition": `attachment; filename="${(v.file_name ?? "video.mp4").replace(/[^\w.\- ]/g, "_")}"` } : {};
      return json({ url: await presign("GET", v.r2_key, params, b.download ? 600 : 14400) });
    }

    const { data: isAdmin } = await user.rpc("has_role", { _user_id: u.user.id, _role: "admin" });
    if (!isAdmin) return json({ error: "Alleen HIBE" }, 403);


    if (b.action === "create") {
      let itemId = b.item_id, clientId = b.client_id;
      const uploader = b.uploader_id ?? u.user.id;
      if (itemId) {
        const { data: it } = await admin.from("video_items").select("client_id").eq("id", itemId).single();
        if (!it) return json({ error: "Video niet gevonden" }, 404);
        clientId = it.client_id;
      } else {
        if (!clientId || !b.title) return json({ error: "Klant en titel zijn verplicht" }, 400);
        const { data: it, error } = await admin.from("video_items").insert({ client_id: clientId, title: b.title, created_by: uploader }).select("id").single();
        if (error) throw error; itemId = it.id;
      }
      const { data: last } = await admin.from("video_versions").select("version").eq("item_id", itemId).order("version", { ascending: false }).limit(1).maybeSingle();
      const version = (last?.version ?? 0) + 1;
      const safe = b.file_name.replace(/[^\w.\-]+/g, "_").slice(-120);
      const key = `${clientId}/${itemId}/v${version}-${crypto.randomUUID().slice(0, 8)}-${safe}`;
      const xml = await call("POST", key, "?uploads");
      const uploadId = xml.match(/<UploadId>([^<]+)<\/UploadId>/)?.[1];
      if (!uploadId) throw new Error("Upload kon niet starten");
      const { data: ver, error } = await admin.from("video_versions").insert({ item_id: itemId, version, r2_key: key, file_name: b.file_name, size_bytes: b.size, mime_type: b.mime ?? null, upload_id: uploadId, uploaded_by: uploader }).select("id").single();
      if (error) throw error;
      return json({ item_id: itemId, version_id: ver.id, version, ...(await signAll(key, uploadId, b.size)) });
    }

    const { data: ver } = await admin.from("video_versions").select("*").eq("id", (b as { version_id?: string }).version_id ?? "00000000-0000-0000-0000-000000000000").maybeSingle();

    if (b.action === "ai_copy_put" || b.action === "ai_copy_url") {
      if (!ver || ver.upload_status !== "ready") return json({ error: "Video niet gevonden" }, 404);
      return json({ url: await presign(b.action === "ai_copy_put" ? "PUT" : "GET", aiCopyKey(ver.id), {}, 900) });
    }
    if (b.action === "sign_parts") {
      // Stale resume (upload deleted or already finished): tell the browser to start fresh.
      if (!ver || ver.upload_status !== "uploading") return json({ gone: true });
      const xml = await call("GET", ver.r2_key, `?uploadId=${encodeURIComponent(ver.upload_id)}&max-parts=10000`);
      const done = [...xml.matchAll(/<Part>[\s\S]*?<PartNumber>(\d+)<\/PartNumber>[\s\S]*?<ETag>([^<]+)<\/ETag>[\s\S]*?<\/Part>/g)].map((m) => ({ PartNumber: Number(m[1]), ETag: m[2].replace(/&quot;/g, '"') }));
      const first = xml.match(/<Part>[\s\S]*?<PartNumber>1<\/PartNumber>[\s\S]*?<Size>(\d+)<\/Size>/);
      const legacy = new Date(ver.created_at) < new Date("2026-11-16T10:05:00Z") || (first && Number(first[1]) > PART);
      const partSize = legacy ? LEGACY_PART : PART;
      return json({ done, ...(await signAll(ver.r2_key, ver.upload_id, ver.size_bytes, partSize)) });
    }
    if (b.action === "complete") {
      if (!ver || ver.upload_status !== "uploading") return json({ error: "Upload niet gevonden" }, 404);
      const parts = [...b.parts].sort((a, c) => a.PartNumber - c.PartNumber).map((x) => `<Part><PartNumber>${x.PartNumber}</PartNumber><ETag>${x.ETag.replace(/[<>&]/g, "")}</ETag></Part>`).join("");
      await call("POST", ver.r2_key, `?uploadId=${encodeURIComponent(ver.upload_id)}`, `<CompleteMultipartUpload>${parts}</CompleteMultipartUpload>`);
      // A version uploaded in the CapCut step (approved_internal) is marked as CapCut work and gets an internal check before it goes to the client.
      const { data: cur } = await admin.from("video_items").select("status").eq("id", ver.item_id).single();
      const fromCapcut = cur?.status === "approved_internal";
      // A brand-new video uploaded on a specific step page lands in that step.
      // Processed feedback on a montage goes straight on to CapCut; the CapCut version then gets the next internal check.
      // Processed feedback on a CapCut edit goes back to the internal check.
      const { count: capcutVersions } = await admin.from("video_versions").select("id", { count: "exact", head: true }).eq("item_id", ver.item_id).eq("source", "capcut").eq("upload_status", "ready");
      const feedbackDone = cur?.status === "feedback" && !capcutVersions;
      const next = feedbackDone ? "approved_internal" : ver.version === 1 && b.target_status && b.target_status !== "approved_internal" ? b.target_status : "internal_review";
      await admin.from("video_versions").update({ upload_status: "ready", upload_id: null, source: fromCapcut ? "capcut" : "upload" }).eq("id", ver.id);
      await admin.from("video_items").update({ current_version: ver.version, status: next }).eq("id", ver.item_id);
      return json({ ok: true });
    }
    if (b.action === "abort") {
      if (!ver || ver.upload_status !== "uploading") return json({ ok: true });
      await call("DELETE", ver.r2_key, `?uploadId=${encodeURIComponent(ver.upload_id)}`).catch(() => {});
      await admin.from("video_versions").delete().eq("id", ver.id);
      const { count } = await admin.from("video_versions").select("id", { count: "exact", head: true }).eq("item_id", ver.item_id);
      if (!count) await admin.from("video_items").delete().eq("id", ver.item_id);
      return json({ ok: true });
    }
    if (b.action === "delete_item") {
      const { data: vs, error: versionError } = await admin.from("video_versions").select("id,r2_key,upload_id,upload_status").eq("item_id", b.item_id);
      if (versionError) throw versionError;
      for (const v of vs ?? []) {
        if (v.upload_id) await call("DELETE", v.r2_key, `?uploadId=${encodeURIComponent(v.upload_id)}`, undefined, true);
        await call("DELETE", v.r2_key, "", undefined, true);
        await call("DELETE", aiCopyKey(v.id), "", undefined, true);
      }
      const { error: deleteError } = await admin.from("video_items").delete().eq("id", b.item_id);
      if (deleteError) throw deleteError;
      return json({ ok: true });
    }
    return json({ error: "Onbekende actie" }, 400);
  } catch (e) {
    console.error(e);
    return json({ error: e instanceof Error ? e.message : String(e) }, 500);
  }
});

async function signAll(key: string, uploadId: string, size: number, part = PART) {
  const count = Math.max(1, Math.ceil(size / part));
  const urls = await Promise.all(Array.from({ length: count }, (_, i) => presign("PUT", key, { partNumber: String(i + 1), uploadId })));
  return { part_size: part, urls };
}
