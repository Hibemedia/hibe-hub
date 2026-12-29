import { createFileRoute } from "@tanstack/react-router";
import Branding from "@/pages/Branding";

export const Route = createFileRoute("/hibe/klant/$id/branding")({
  component: Branding,
});
