import { createFileRoute } from "@tanstack/react-router";
import Wrapped from "@/pages/Wrapped";
import { FullClientOnly } from "@/components/EnvRoutes";

export const Route = createFileRoute("/_client/wrapped")({
  component: () => (
    <FullClientOnly feature="wrapped"><Wrapped /></FullClientOnly>
  ),
});
