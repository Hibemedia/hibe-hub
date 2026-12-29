import { useCallback, useEffect, useState } from "react";

import { ApiError, getMe, type GetMeOutput } from "./api.gen";
import { BackendUnavailableError } from "./lovable-api";
import { useSession } from "./supabase-auth";

export type MeLoad = { state: "loading" } | { state: "ready"; me: GetMeOutput } | { state: "failed"; message: string };

// The last answer, kept per signed-in account so moving between screens does not ask again.
let cached: { userId: string; me: GetMeOutput } | null = null;

/** Who is signed in: the same account, role and client as on the website. */
export function useMe() {
  const { session } = useSession();
  const userId = session?.user.id ?? null;
  const [load, setLoad] = useState<MeLoad>(() =>
    cached && cached.userId === userId ? { state: "ready", me: cached.me } : { state: "loading" },
  );

  const fetchMe = useCallback(async () => {
    if (!userId) return;
    if (cached?.userId === userId) {
      setLoad({ state: "ready", me: cached.me });
      return;
    }
    setLoad({ state: "loading" });
    try {
      const me = await getMe();
      cached = { userId, me };
      setLoad({ state: "ready", me });
    } catch (error) {
      const message =
        error instanceof BackendUnavailableError
          ? "In deze weergave is er geen verbinding met de gegevens."
          : error instanceof ApiError && error.status === 401
            ? "Je sessie is verlopen. Log opnieuw in."
            : "Je gegevens konden niet worden opgehaald.";
      setLoad({ state: "failed", message });
    }
  }, [userId]);

  useEffect(() => {
    if (!userId) cached = null;
    void fetchMe();
  }, [fetchMe, userId]);

  return { load, fetchMe };
}
