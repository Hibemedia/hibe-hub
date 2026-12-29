import { createFileRoute } from "@tanstack/react-router";
import { VideosRedirect } from "@/components/VideosRedirect";

export const Route = createFileRoute("/hibe_/als/$id/video-approval")({
  component: VideosRedirect,
});
