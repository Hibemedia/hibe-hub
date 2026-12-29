import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiGet, apiHandlers } from "@/lib/api-route";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// A link that opens one library file for five minutes. Both the row and the signature are read as the caller,
// so a file of another client is a 404 here and refused by storage.
export const Route = createFileRoute("/api/public/client-library/$id/link")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getClientLibraryFileLink",
        input: z.object({ id: z.string() }),
        output: z.object({ url: z.string(), name: z.string() }),
        handler: async ({ input, supabase }) => {
          if (!UUID.test(input.id)) throw apiError(404, "Bestand niet gevonden");
          const { data: file, error } = await supabase.from("library_files").select("file_name,storage_path").eq("id", input.id).maybeSingle();
          if (error) throw error;
          if (!file) throw apiError(404, "Bestand niet gevonden");
          const signed = await supabase.storage.from("library").createSignedUrl(file.storage_path, 300);
          if (signed.error || !signed.data?.signedUrl) throw apiError(404, "Bestand niet gevonden");
          return { url: signed.data.signedUrl, name: file.file_name };
        },
      }),
    ),
  },
});
