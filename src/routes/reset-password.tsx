import { createFileRoute } from "@tanstack/react-router";
import ResetPassword from "@/pages/ResetPassword";

export const Route = createFileRoute("/reset-password")({
  // Reads the one-time credentials from the browser address, so it renders in the browser only.
  ssr: false,
  component: ResetPassword,
});
