import { createFileRoute } from "@tanstack/react-router";
import Klanten from "@/pages/Klanten";

export const Route = createFileRoute("/hibe/klanten/beheer")({
  component: Klanten,
});
