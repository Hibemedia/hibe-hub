import { createFileRoute } from "@tanstack/react-router";
import { HibeEnv } from "@/components/EnvRoutes";

export const Route = createFileRoute("/hibe")({
  // Signed-in area: everything here depends on the browser session, so it renders in the browser only.
  ssr: false,
  component: HibeEnv,
});
