import { createFileRoute } from "@tanstack/react-router";
import Performance from "@/pages/Performance";
import { FullClientOnly } from "@/components/EnvRoutes";

export const Route = createFileRoute("/hibe/klant/$id/performance")({
  component: () => (
    <FullClientOnly feature="performance"><Performance /></FullClientOnly>
  ),
});
