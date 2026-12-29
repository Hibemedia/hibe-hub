import { createFileRoute } from "@tanstack/react-router";

import { apiGet, apiHandlers } from "@/lib/api-route";
import { categoryLabel, ClientLibrary, fileSize, networkLabel, shortDate } from "@/lib/api-schemas/client-app";
import { callerClient, thumbLinks } from "@/lib/client-app.server";
import { groupPosted, type PostedRow } from "@/lib/posted-videos";

const SHOWN = 30;

// Branding & Archief for the caller's own client: archived videos, posted social videos and the files HIBE put ready.
export const Route = createFileRoute("/api/public/client-library")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getClientLibrary",
        output: ClientLibrary,
        handler: async ({ supabase, userId }) => {
          const client = await callerClient(supabase, userId);
          if (!client) return { archive: [], posted: [], postedTotal: 0, files: [] };
          const [archive, posted, files] = await Promise.all([
            supabase.from("video_items").select("id,title,status_changed_at").eq("client_id", client.id).eq("status", "archived")
              .gt("current_version", 0).is("trashed_at", null).order("status_changed_at", { ascending: false }).order("id").limit(300),
            supabase.from("videos").select("id,network,title,views,published_at,url,thumbnail_url").eq("client_id", client.id)
              .order("views", { ascending: false, nullsFirst: false }).order("id").limit(500),
            supabase.from("library_files").select("id,file_name,category,description,mime_type,size_bytes").eq("client_id", client.id)
              .order("created_at", { ascending: false }).order("id").limit(500),
          ]);
          if (archive.error) throw archive.error;
          if (posted.error) throw posted.error;
          if (files.error) throw files.error;
          const grouped = groupPosted((posted.data ?? []) as PostedRow[]);
          const top = grouped.slice(0, SHOWN);
          const links = await thumbLinks(supabase, top.map((v) => v.thumbnail_url));
          return {
            archive: (archive.data ?? []).map((v) => ({ id: v.id, title: v.title, dateLabel: shortDate(v.status_changed_at) })),
            posted: top.map((v) => ({
              id: v.id, title: v.title || "Zonder titel", views: v.views, dateLabel: shortDate(v.published_at),
              thumb: (v.thumbnail_url && links.get(v.thumbnail_url)) || null,
              posts: v.posts.map((p) => ({ label: networkLabel(p.network), url: p.url && /^https?:\/\//i.test(p.url) ? p.url : null })),
            })),
            postedTotal: grouped.length,
            files: (files.data ?? []).map((f) => ({
              id: f.id, name: f.file_name, category: categoryLabel(f.category), description: f.description || null,
              size: fileSize(f.size_bytes), image: (f.mime_type ?? "").startsWith("image/"),
            })),
          };
        },
      }),
    ),
  },
});
