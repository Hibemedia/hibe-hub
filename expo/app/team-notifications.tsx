import { Notifications } from "@/components/Notifications";
import { listTeamNotifications, markTeamNotificationsRead } from "@/lib/api.gen";
import { openTeamTarget, teamTargetOpens } from "@/lib/team-target";

/** Meldingen for the HIBE team: the same rows and read marks as the bell on the website. */
export default function TeamNotificationsScreen() {
  return (
    <Notifications
      team
      list={listTeamNotifications}
      mark={(ids) => markTeamNotificationsRead(ids === null ? {} : { ids })}
      opens={(n) => teamTargetOpens(n.to) || !!n.editId}
      open={(n) => openTeamTarget(n.to, n.targetId, { seconds: n.seconds, editId: n.editId })}
    />
  );
}
