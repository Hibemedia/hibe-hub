import { createFileRoute } from "@tanstack/react-router";
import ContentMoments from "@/pages/ContentMoments";

export const Route = createFileRoute("/hibe_/als/$id/content-moments")({
  component: ContentMoments,
});
