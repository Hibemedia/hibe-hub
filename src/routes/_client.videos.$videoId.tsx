import { createFileRoute } from "@tanstack/react-router";
import ClientReview from "@/pages/videos/ClientReview";

export const Route = createFileRoute("/_client/videos/$videoId")({
  component: ClientReview,
});
