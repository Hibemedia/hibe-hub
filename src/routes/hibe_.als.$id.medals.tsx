import { createFileRoute } from "@tanstack/react-router";
import Medals from "@/pages/Medals";
import { FullClientOnly } from "@/components/EnvRoutes";

export const Route = createFileRoute("/hibe_/als/$id/medals")({
  component: () => (
    <FullClientOnly feature="medals"><Medals /></FullClientOnly>
  ),
});
