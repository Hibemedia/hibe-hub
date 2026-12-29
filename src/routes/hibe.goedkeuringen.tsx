import { createFileRoute } from "@tanstack/react-router";
import { Navigate } from "@/lib/router-compat";

export const Route = createFileRoute("/hibe/goedkeuringen")({
  component: () => (
    <Navigate to="/hibe/videos" replace />
  ),
});
