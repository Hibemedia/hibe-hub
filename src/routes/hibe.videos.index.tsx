import { createFileRoute } from "@tanstack/react-router";
import MediaOverview from "@/pages/hibe/videos/MediaOverview";

export const Route = createFileRoute("/hibe/videos/")({
  component: MediaOverview,
});
