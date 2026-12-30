import { useAppColorScheme, useThemeColors } from "@/lib/theme";

// The checklist's own status colours, the same soft tones as on the website, with a dark counterpart.
const tones: Record<string, { light: [string, string]; dark: [string, string] }> = {
  to_post: { light: ["#fef3c8", "#76430a"], dark: ["#432d14", "#f5e4a3"] },
  internal_check: { light: ["#ffedd6", "#7d3d12"], dark: ["#432714", "#f5d1a3"] },
  client_check: { light: ["#d3f4f8", "#0d5e73"], dark: ["#143a43", "#a7e8f1"] },
  in_progress: { light: ["#dcebfe", "#1b4298"], dark: ["#142343", "#a3c7f5"] },
  to_schedule: { light: ["#f2e5ff", "#5b248f"], dark: ["#2c1443", "#cca3f5"] },
  scheduled: { light: ["#d2f9e7", "#17694b"], dark: ["#144332", "#a5f3cf"] },
};

/** Background and text colour for a checklist status; an empty or unknown status reads as neutral. */
export function useSocialTone(): (status: string) => { background: string; text: string } {
  const scheme = useAppColorScheme();
  const colors = useThemeColors();
  return (status) => {
    const tone = tones[status]?.[scheme];
    return tone ? { background: tone[0], text: tone[1] } : { background: colors.muted, text: colors.mutedForeground };
  };
}
