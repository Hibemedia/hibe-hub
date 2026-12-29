import { useEffect, type ReactNode } from "react";
import { QueryClientProvider, type QueryClient } from "@tanstack/react-query";
import { createRootRouteWithContext, HeadContent, Outlet, Scripts, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthContextProvider } from "@/context/AuthContext.jsx";
import { ClientProvider } from "@/context/ClientContext";
import NotFound from "@/pages/NotFound";
import { reportLovableError } from "@/lib/lovable-error-reporting";
import appCss from "../styles.css?url";

const DESCRIPTION = "Cijfers, video's en goedkeuringen van je content bij HIBE Media.";

// ported from main.tsx — a password or invite mail link can land on any page; open the
// new-password form with the one-time credentials intact, before the app starts.
// Same rule as passwordLinkTarget() in src/lib/passwordRecovery.ts.
const PASSWORD_LINK_SCRIPT = `(function(){try{var u=new URL(location.href);var h=new URLSearchParams(u.hash.slice(1));var t=u.searchParams.get("type")||h.get("type");if((t==="recovery"||t==="invite")&&u.pathname!=="/reset-password"){location.replace("/reset-password"+u.search+u.hash);}}catch(e){}})();`;

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1.0" },
      { title: "HIBE Hub" },
      { name: "theme-color", content: "#111111" },
      { name: "description", content: DESCRIPTION },
      { name: "author", content: "Lovable" },
      { property: "og:title", content: "HIBE Hub" },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { property: "og:image", content: "https://hibespace.com/og-image.png" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:image", content: "https://hibespace.com/og-image.png" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "icon", type: "image/png", sizes: "64x64", href: "/favicon.png?v=wordmark" },
      { rel: "icon", type: "image/png", sizes: "32x32", href: "/favicon-32.png?v=wordmark" },
      { rel: "icon", type: "image/png", sizes: "16x16", href: "/favicon-16.png?v=wordmark" },
      { rel: "apple-touch-icon", sizes: "180x180", href: "/apple-touch-icon.png?v=wordmark" },
      { rel: "manifest", href: "/site.webmanifest?v=wordmark" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      { rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=Urbanist:wght@300;400;500;600;700;800&family=Noto+Color+Emoji&display=swap" },
    ],
    scripts: [{ children: PASSWORD_LINK_SCRIPT }],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFound,
  errorComponent: RootError,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="nl" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  return (
    <QueryClientProvider client={queryClient}>
      <AuthContextProvider>
        <ClientProvider>
          <TooltipProvider>
            <Toaster />
            <Sonner />
            <Outlet />
          </TooltipProvider>
        </ClientProvider>
      </AuthContextProvider>
    </QueryClientProvider>
  );
}

function RootError({ error, reset }: ErrorComponentProps) {
  const router = useRouter();
  useEffect(() => {
    console.error(error);
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);
  return (
    <div data-error-page="This page didn't load" className="flex min-h-screen items-center justify-center bg-background p-6 text-foreground">
      <div className="max-w-md space-y-4 text-center">
        <h1 className="text-2xl font-bold">Deze pagina is niet geladen</h1>
        <p className="text-sm text-muted-foreground">Er ging iets mis. Probeer het opnieuw of ga terug naar het begin.</p>
        <div className="flex justify-center gap-2">
          <button
            type="button"
            onClick={() => { router.invalidate(); reset(); }}
            className="inline-flex h-10 items-center rounded-control bg-primary px-4 text-sm font-medium text-primary-foreground"
          >
            Opnieuw proberen
          </button>
          <a href="/" className="inline-flex h-10 items-center rounded-control border border-border bg-card px-4 text-sm font-medium">
            Naar het begin
          </a>
        </div>
      </div>
    </div>
  );
}
