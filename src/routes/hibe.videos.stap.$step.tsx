import { createFileRoute } from "@tanstack/react-router";
import MediaStep from "@/pages/hibe/videos/MediaStep";

export const Route = createFileRoute("/hibe/videos/stap/$step")({
  component: MediaStep,
});
