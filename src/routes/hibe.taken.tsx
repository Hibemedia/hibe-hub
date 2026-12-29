import { createFileRoute } from "@tanstack/react-router";
import HibeTaken from "@/pages/hibe/HibeTaken";

export const Route = createFileRoute("/hibe/taken")({
  component: HibeTaken,
});
