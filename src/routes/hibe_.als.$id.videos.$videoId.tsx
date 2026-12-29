import { createFileRoute } from "@tanstack/react-router";
import ClientReview from "@/pages/videos/ClientReview";

export const Route = createFileRoute("/hibe_/als/$id/videos/$videoId")({
  component: ClientReview,
});
