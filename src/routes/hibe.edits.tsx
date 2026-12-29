import { createFileRoute } from "@tanstack/react-router";
import HibeEdits from "@/pages/hibe/HibeEdits";

export const Route = createFileRoute("/hibe/edits")({
  component: HibeEdits,
});
