import { createFileRoute } from "@tanstack/react-router";
import HibeInstellingen from "@/pages/hibe/HibeInstellingen";

export const Route = createFileRoute("/hibe/instellingen")({
  component: HibeInstellingen,
});
