import { createFileRoute } from "@tanstack/react-router";
import Planning from "@/pages/Planning";
import { FullClientOnly } from "@/components/EnvRoutes";

export const Route = createFileRoute("/hibe/klant/$id/planning")({
  component: () => (
    <FullClientOnly feature="planning"><Planning /></FullClientOnly>
  ),
});
