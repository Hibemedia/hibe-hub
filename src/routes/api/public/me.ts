import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers } from "@/lib/api-route";

// Who is signed in on the phone: the same account, role and client as on the website.
const Me = z.object({
  id: z.uuid(),
  email: z.string(),
  firstName: z.string(),
  role: z.enum(["admin", "client", "none"]),
  clientName: z.string().nullable(),
});

export const Route = createFileRoute("/api/public/me")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getMe",
        output: Me,
        handler: async ({ supabase, userId }) => {
          const [profile, roles] = await Promise.all([
            supabase.from("users").select("id, email, first_name, full_name, client_id").eq("id", userId).maybeSingle(),
            supabase.from("user_roles").select("role").eq("user_id", userId),
          ]);
          if (profile.error) throw profile.error;
          if (roles.error) throw roles.error;
          const row = profile.data;
          const names = (roles.data ?? []).map((r) => r.role);
          const role: z.infer<typeof Me>["role"] = names.includes("admin") ? "admin" : names.includes("client") ? "client" : "none";
          let clientName: string | null = null;
          if (role === "client" && row?.client_id) {
            const client = await supabase.from("clients").select("name").eq("id", row.client_id).maybeSingle();
            if (client.error) throw client.error;
            clientName = client.data?.name ?? null;
          }
          const email = row?.email ?? "";
          const firstName = row?.first_name?.trim() || row?.full_name?.trim().split(/\s+/)[0] || email.split("@")[0] || "";
          return { id: userId, email, firstName, role, clientName };
        },
      }),
    ),
  },
});
