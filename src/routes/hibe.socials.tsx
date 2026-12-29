import { createFileRoute } from "@tanstack/react-router";
import HibeSocials from "@/pages/hibe/HibeSocials";

export const Route = createFileRoute("/hibe/socials")({
  component: HibeSocials,
});
