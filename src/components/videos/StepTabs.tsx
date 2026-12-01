import { useLocation, useNavigate } from "react-router-dom";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useMediaCounts } from "@/components/AppSidebar";
import { EDITS_URL, MediaNavItem, feedbackUrl, isMediaActive, mediaLeaves, stepUrl } from "@/lib/mediaNav";

export type StepTabSet = "production" | "feedback" | "planned";
/** Pages that belong together in the menu, shown as tabs at the top of each of them. */
const SETS: Record<StepTabSet, { label: string; tabs: MediaNavItem[] }> = {
  production: { label: "Productie & Edits", tabs: [{ title: "Edits", url: EDITS_URL }, { title: "CapCut edits", url: stepUrl("approved_internal"), count: "approved_internal" }] },
  feedback: { label: "Feedback verwerken", tabs: [{ title: "Feedback: Edits", url: feedbackUrl("edit"), count: "feedback_edit", soort: "edit" }, { title: "Feedback: CapCut", url: feedbackUrl("capcut"), count: "feedback_capcut", soort: "capcut" }] },
  planned: { label: "Goedgekeurd / Ingepland", tabs: [{ title: "Goedgekeurd", url: stepUrl("approved_client"), count: "approved_client" }, { title: "Ingepland", url: stepUrl("scheduled"), count: "scheduled" }] },
};

export function StepTabs({ set }: { set: StepTabSet }) {
  const nav = useNavigate();
  const { pathname, search } = useLocation();
  const { data: counts = {} } = useMediaCounts(true);
  const { label, tabs } = SETS[set];
  const current = tabs.find((t) => isMediaActive(t, pathname, search)) ?? tabs[0];
  return (
    <SegmentedControl label={label} value={current.url} onChange={(url) => nav(url)}
      options={tabs.map((t) => ({ value: t.url, label: <>{t.title}{t.count && counts[t.count] ? <span className="ml-1.5 tabular opacity-70">{counts[t.count]}</span> : null}</> }))} />
  );
}

/** Phone: the Media Management menu as one dropdown, since the side menu is hidden there. */
export function MediaNavSelect() {
  const nav = useNavigate();
  const { pathname, search } = useLocation();
  const leaves = mediaLeaves();
  const current = leaves.find((l) => isMediaActive(l, pathname, search));
  return (
    <Select value={current?.url ?? ""} onValueChange={(v) => nav(v)}>
      <SelectTrigger aria-label="Kies onderdeel van Media" className="md:hidden"><SelectValue placeholder="Media" /></SelectTrigger>
      <SelectContent>{leaves.map((s) => <SelectItem key={s.url} value={s.url}>{s.title}</SelectItem>)}</SelectContent>
    </Select>
  );
}
