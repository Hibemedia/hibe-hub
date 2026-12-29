import { createFileRoute } from "@tanstack/react-router";
import { ViewAsEnv } from "@/components/EnvRoutes";

export const Route = createFileRoute("/hibe_/als/$id")({
  // Signed-in area: everything here depends on the browser session, so it renders in the browser only.
  ssr: false,
  component: ViewAsEnv,
});
