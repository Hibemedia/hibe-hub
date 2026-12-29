import { createFileRoute } from "@tanstack/react-router";
import HibeReview from "@/pages/hibe/videos/HibeReview";

export const Route = createFileRoute("/hibe/videos/$id")({
  component: HibeReview,
});
