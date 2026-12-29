import { useLocation } from "@/lib/router-compat";

/** Base path for client pages: "" in the client environment, "/hibe/klant/:id" inside HIBE, "/hibe/als/:id" when viewing as a client. */
export function useBase() {
  const { pathname } = useLocation();
  const m = pathname.match(/^\/hibe\/(klant|als)\/([^/]+)/);
  return m ? `/hibe/${m[1]}/${m[2]}` : "";
}
