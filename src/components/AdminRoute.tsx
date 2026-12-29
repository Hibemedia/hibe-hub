import type { ReactElement } from "react";
import { Navigate } from "@/lib/router-compat";
import { useClient } from "@/context/ClientContext";

export default function AdminRoute({ children }: { children: ReactElement }) {
  const { isAdmin, ready } = useClient();
  if (!ready) return <div className="p-6 text-sm text-muted-foreground">Laden…</div>;
  if (!isAdmin) return <Navigate to="/" replace />;
  return children;
}
