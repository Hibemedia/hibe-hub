import { createFileRoute } from "@tanstack/react-router";
import Branding from "@/pages/Branding";

export const Route = createFileRoute("/_client/branding")({
  component: Branding,
});
