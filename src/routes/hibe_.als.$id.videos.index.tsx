import { createFileRoute } from "@tanstack/react-router";
import ClientVideos from "@/pages/videos/ClientVideos";

export const Route = createFileRoute("/hibe_/als/$id/videos/")({
  component: ClientVideos,
});
