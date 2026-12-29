import { createFileRoute } from "@tanstack/react-router";
import Branding from "@/pages/Branding";

export const Route = createFileRoute("/hibe_/als/$id/branding")({
  component: Branding,
});
