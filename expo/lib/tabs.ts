import type { AndroidSymbol, SFSymbol } from "expo-symbols";

import { palette } from "./theme";

/** The client's main sections, shared by the phone tab bar and the one in the web preview. */
export const tabs: { name: string; title: string; sf: { default: SFSymbol; selected: SFSymbol }; md: AndroidSymbol }[] = [
  { name: "home", title: "Home", sf: { default: "house", selected: "house.fill" }, md: "home" },
  { name: "videos", title: "Video's", sf: { default: "play.rectangle", selected: "play.rectangle.fill" }, md: "smart_display" },
  { name: "chat", title: "Chat", sf: { default: "bubble.left.and.bubble.right", selected: "bubble.left.and.bubble.right.fill" }, md: "forum" },
  { name: "results", title: "Resultaten", sf: { default: "chart.bar", selected: "chart.bar.fill" }, md: "bar_chart" },
  { name: "more", title: "Meer", sf: { default: "ellipsis.circle", selected: "ellipsis.circle.fill" }, md: "more_horiz" },
];

export const accent = palette.light.foreground;
export const accentTint = palette.light.accent;

/** The HIBE team's main sections. Their route names differ from the client's, so both sets live side by side. */
export const teamTabs: typeof tabs = [
  { name: "today", title: "Mijn dag", sf: { default: "checklist", selected: "checklist" }, md: "checklist" },
  { name: "team-videos", title: "Video's", sf: { default: "play.rectangle", selected: "play.rectangle.fill" }, md: "smart_display" },
  { name: "klantchat", title: "Chat", sf: { default: "bubble.left.and.bubble.right", selected: "bubble.left.and.bubble.right.fill" }, md: "forum" },
  { name: "team-agenda", title: "Agenda", sf: { default: "calendar", selected: "calendar" }, md: "calendar_today" },
  { name: "team-more", title: "Meer", sf: { default: "ellipsis.circle", selected: "ellipsis.circle.fill" }, md: "more_horiz" },
];
