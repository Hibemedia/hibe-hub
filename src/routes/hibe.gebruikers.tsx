import { createFileRoute } from "@tanstack/react-router";
import GebruikersBeheer from "@/pages/GebruikersBeheer";

export const Route = createFileRoute("/hibe/gebruikers")({
  component: GebruikersBeheer,
});
