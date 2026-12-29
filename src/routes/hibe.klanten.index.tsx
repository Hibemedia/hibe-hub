import { createFileRoute } from "@tanstack/react-router";
import HibeKlanten from "@/pages/hibe/HibeKlanten";

export const Route = createFileRoute("/hibe/klanten/")({
  component: HibeKlanten,
});
