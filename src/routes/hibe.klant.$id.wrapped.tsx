import { createFileRoute } from "@tanstack/react-router";
import Wrapped from "@/pages/Wrapped";
import { FullClientOnly } from "@/components/EnvRoutes";

export const Route = createFileRoute("/hibe/klant/$id/wrapped")({
  component: () => (
    <FullClientOnly feature="wrapped"><Wrapped /></FullClientOnly>
  ),
});
