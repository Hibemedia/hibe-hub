import { createFileRoute } from "@tanstack/react-router";
import { VideosRedirect } from "@/components/VideosRedirect";

export const Route = createFileRoute("/_client/video-approval")({
  component: VideosRedirect,
});
