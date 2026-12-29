import { createFileRoute } from "@tanstack/react-router";
import { HibeClientScope } from "@/components/EnvRoutes";

export const Route = createFileRoute("/hibe/klant/$id")({
  component: HibeClientScope,
});
