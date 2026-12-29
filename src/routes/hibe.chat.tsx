import { createFileRoute } from "@tanstack/react-router";
import HibeChat from "@/pages/hibe/HibeChat";

export const Route = createFileRoute("/hibe/chat")({
  component: HibeChat,
});
