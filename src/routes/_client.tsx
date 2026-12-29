import { createFileRoute } from "@tanstack/react-router";
import { ClientEnv } from "@/components/EnvRoutes";

export const Route = createFileRoute("/_client")({
  // Signed-in area: everything here depends on the browser session, so it renders in the browser only.
  ssr: false,
  component: ClientEnv,
});
