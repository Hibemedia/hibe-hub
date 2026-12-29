import { createFileRoute } from "@tanstack/react-router";
import HibeDashboard from "@/pages/hibe/HibeDashboard";

export const Route = createFileRoute("/hibe/")({
  component: HibeDashboard,
});
