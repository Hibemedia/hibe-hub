import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers } from "@/lib/api-route";
import { wrappedYear } from "@/lib/wrapped";

// Who is signed in on the phone: the same account, role and client as on the website.
import { logoUrl } from "@/lib/api-schemas/client-app";
import { avatarUrl } from "@/lib/api-schemas/client-chat";
const Me = z.object({
  id: z.uuid(),
  email: z.string(),
  firstName: z.string(),
  role: z.enum(["admin", "client", "none"]),
  clientName: z.string().nullable(),
  // Video-only package: Planning, Resultaten, Medailles and Wrapped show a lock.
  videoOnly: z.boolean(),
  // The client's own logo, read through client-thumb with the phone's sign-in; null when HIBE has not set one.
  clientLogo: z.string().nullable().optional(),
  // The year Wrapped shows now (December, and January for the year before); null outside that season.
  wrappedYear: z.number().nullable(),
  // For the profile row at the top of Meer: full name, job title (or HIBE role) and photo.
  name: z.string().optional(),
  jobTitle: z.string().optional(),
  avatar: z.string().nullable().optional(),
});

export const Route = createFileRoute("/api/public/me")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getMe",
        output: Me,
        handler: async ({ supabase, userId }) => {
          const [profile, roles] = await Promise.all([
            supabase.from("users").select("id, email, first_name, last_name, full_name, job_title, avatar_url, client_id").eq("id", userId).maybeSingle(),
            supabase.from("user_roles").select("role").eq("user_id", userId),
          ]);
          if (profile.error) throw profile.error;
          if (roles.error) throw roles.error;
          const row = profile.data;
          const names = (roles.data ?? []).map((r) => r.role);
          const role: z.infer<typeof Me>["role"] = names.includes("admin") ? "admin" : names.includes("client") ? "client" : "none";
          let clientName: string | null = null;
          let videoOnly = false;
          let clientLogo: string | null = null;
          if (role === "client" && row?.client_id) {
            const client = await supabase.from("clients").select("name, video_only, logo_url").eq("id", row.client_id).maybeSingle();
            if (client.error) throw client.error;
            clientName = client.data?.name ?? null;
            videoOnly = client.data?.video_only ?? false;
            clientLogo = logoUrl(client.data?.logo_url);
          }
          const email = row?.email ?? "";
          const firstName = row?.first_name?.trim() || row?.full_name?.trim().split(/\s+/)[0] || email.split("@")[0] || "";
          let teamRole = "";
          if (role === "admin") {
            const team = await supabase.from("team_roles").select("role").eq("user_id", userId).maybeSingle();
            teamRole = team.data?.role === "beheerder" ? "Beheerder" : "Editor";
          }
          const name = `${row?.first_name ?? ""} ${row?.last_name ?? ""}`.trim() || row?.full_name?.trim() || firstName;
          return { name, jobTitle: row?.job_title?.trim() || teamRole, avatar: avatarUrl(row?.avatar_url), id: userId, email, firstName, role, clientName, videoOnly, clientLogo, wrappedYear: role === "client" ? wrappedYear(new Date()) : null };
        },
      }),
    ),
  },
});
