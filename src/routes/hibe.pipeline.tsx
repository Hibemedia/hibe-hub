import { createFileRoute } from "@tanstack/react-router";
import HibePipeline from "@/pages/hibe/HibePipeline";

export const Route = createFileRoute("/hibe/pipeline")({
  component: HibePipeline,
});
