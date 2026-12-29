import { createFileRoute } from "@tanstack/react-router";
import Planning from "@/pages/Planning";
import { FullClientOnly } from "@/components/EnvRoutes";

export const Route = createFileRoute("/_client/planning")({
  component: () => (
    <FullClientOnly feature="planning"><Planning /></FullClientOnly>
  ),
});
