import { createFileRoute } from "@tanstack/react-router";
import HibeAanvragen from "@/pages/hibe/HibeAanvragen";

export const Route = createFileRoute("/hibe/aanvragen")({
  component: HibeAanvragen,
});
