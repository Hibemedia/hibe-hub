import { createFileRoute } from "@tanstack/react-router";
import HibeKlantchat from "@/pages/hibe/HibeKlantchat";

export const Route = createFileRoute("/hibe/klantchat")({
  component: HibeKlantchat,
});
