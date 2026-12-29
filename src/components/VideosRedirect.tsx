import { Navigate } from "@/lib/router-compat";
import { useBase } from "@/lib/paths";

/** Old /video-approval links open the video list of the same environment. */
export function VideosRedirect() {
  const base = useBase();
  return <Navigate to={`${base}/videos`} replace />;
}
