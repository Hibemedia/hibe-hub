import { createFileRoute } from "@tanstack/react-router";
import ClientReview from "@/pages/videos/ClientReview";

export const Route = createFileRoute("/hibe/klant/$id/videos/$videoId")({
  component: ClientReview,
});
