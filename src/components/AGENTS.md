
- Client tour (src/components/ClientTour.tsx, steps in src/lib/clientTour.ts, tested) mounts only in ClientEnv and shows once per user via profiles_settings.tour_seen_at — stored server-side so it does not repeat on another device, and never appears for admins or in view-as.
