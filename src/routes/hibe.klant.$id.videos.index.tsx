import { createFileRoute } from "@tanstack/react-router";
import ClientVideos from "@/pages/videos/ClientVideos";

export const Route = createFileRoute("/hibe/klant/$id/videos/")({
  component: ClientVideos,
});
