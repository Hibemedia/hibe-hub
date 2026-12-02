import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/**
 * Shows a private file without a shareable link: the file is fetched with the signed-in session
 * (access is checked on that request) and handed to the page as a local object URL.
 */
export function useStorageBlobUrl(bucket: string, path: string | null | undefined, enabled = true) {
  const { data } = useQuery({
    queryKey: ["storage-blob", bucket, path],
    enabled: !!path && enabled,
    staleTime: Infinity,
    gcTime: Infinity,
    queryFn: async () => {
      const { data, error } = await supabase.storage.from(bucket).download(path!);
      return error || !data ? null : URL.createObjectURL(data);
    },
  });
  return data ?? null;
}
