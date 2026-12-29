import { createFileRoute } from "@tanstack/react-router";
import Scripts from "@/pages/Scripts";

export const Route = createFileRoute("/hibe_/als/$id/scripts")({
  component: () => (
    <Scripts />
  ),
});
