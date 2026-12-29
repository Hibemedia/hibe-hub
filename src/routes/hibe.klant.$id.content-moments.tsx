import { createFileRoute } from "@tanstack/react-router";
import ContentMoments from "@/pages/ContentMoments";

export const Route = createFileRoute("/hibe/klant/$id/content-moments")({
  component: ContentMoments,
});
