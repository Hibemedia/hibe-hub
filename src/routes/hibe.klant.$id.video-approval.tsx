import { createFileRoute } from "@tanstack/react-router";
import { VideosRedirect } from "@/components/VideosRedirect";

export const Route = createFileRoute("/hibe/klant/$id/video-approval")({
  component: VideosRedirect,
});
