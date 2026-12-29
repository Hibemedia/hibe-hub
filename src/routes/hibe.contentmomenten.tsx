import { createFileRoute } from "@tanstack/react-router";
import HibeContentmomenten from "@/pages/hibe/HibeContentmomenten";

export const Route = createFileRoute("/hibe/contentmomenten")({
  component: HibeContentmomenten,
});
