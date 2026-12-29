import { createFileRoute } from "@tanstack/react-router";
import ContentMoments from "@/pages/ContentMoments";

export const Route = createFileRoute("/_client/content-moments")({
  component: ContentMoments,
});
