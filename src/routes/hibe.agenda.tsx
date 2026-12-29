import { createFileRoute } from "@tanstack/react-router";
import HibeAgenda from "@/pages/hibe/HibeAgenda";

export const Route = createFileRoute("/hibe/agenda")({
  component: HibeAgenda,
});
