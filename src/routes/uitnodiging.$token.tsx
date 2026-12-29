import { createFileRoute } from "@tanstack/react-router";
import InviteLink from "@/pages/InviteLink";

export const Route = createFileRoute("/uitnodiging/$token")({
  component: InviteLink,
});
