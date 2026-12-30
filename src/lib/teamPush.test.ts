import { describe, expect, it } from "vitest";

import { inQuietHours, reminderDates, shootWhen, TEAM_PUSH_DEFAULTS, teamPush, teamRecipients } from "./teamPush";

// December 2026: Amsterdam is UTC+1. 30 Dec is a Wednesday, 2 Jan 2027 a Saturday.
const at = (iso: string) => new Date(iso);

describe("stille uren", () => {
  it("is standaard stil van 19:00 tot 08:00 en in het weekend", () => {
    expect(inQuietHours(TEAM_PUSH_DEFAULTS, at("2026-12-30T17:59:00Z"))).toBe(false); // 18:59
    expect(inQuietHours(TEAM_PUSH_DEFAULTS, at("2026-12-30T18:00:00Z"))).toBe(true); // 19:00
    expect(inQuietHours(TEAM_PUSH_DEFAULTS, at("2026-12-30T06:59:00Z"))).toBe(true); // 07:59
    expect(inQuietHours(TEAM_PUSH_DEFAULTS, at("2026-12-30T07:00:00Z"))).toBe(false); // 08:00
    expect(inQuietHours(TEAM_PUSH_DEFAULTS, at("2027-01-02T11:00:00Z"))).toBe(true); // zaterdag 12:00
  });
  it("volgt de eigen keuze", () => {
    expect(inQuietHours({ ...TEAM_PUSH_DEFAULTS, quiet: false }, at("2027-01-02T22:00:00Z"))).toBe(false);
    expect(inQuietHours({ ...TEAM_PUSH_DEFAULTS, quiet_weekend: false }, at("2027-01-02T11:00:00Z"))).toBe(false);
    expect(inQuietHours({ ...TEAM_PUSH_DEFAULTS, quiet_from: "12:00", quiet_to: "13:00" }, at("2026-12-30T11:30:00Z"))).toBe(true);
  });
});

describe("wie een melding krijgt", () => {
  const now = at("2026-12-30T10:00:00Z");
  it("nooit degene die de actie deed, en niemand dubbel", () => {
    expect(teamRecipients({ candidates: ["a", "b", "b", "c"], actor: "a", prefs: [], kind: "internal_review", now })).toEqual(["b", "c"]);
  });
  it("niet wie deze soort uitzette of stille uren heeft", () => {
    const prefs = [{ user_id: "b", assigned: false }, { user_id: "c", quiet_from: "10:00", quiet_to: "12:00" }];
    expect(teamRecipients({ candidates: ["a", "b", "c"], actor: null, prefs, kind: "assigned", now })).toEqual(["a"]);
    expect(teamRecipients({ candidates: ["a", "b"], actor: null, prefs, kind: "team_chat", now })).toEqual(["a", "b"]);
  });
});

describe("meldingstekst", () => {
  it("bundelt opmerkingen op één video tot één melding met het aantal", () => {
    const one = teamPush.clientVideo({ itemId: "v1", client: "GLU", title: "Zomeractie", approved: false, comments: 1 });
    const three = teamPush.clientVideo({ itemId: "v1", client: "GLU", title: "Zomeractie", approved: false, comments: 3 });
    expect(three.body).toBe("Zomeractie: 3 opmerkingen");
    expect(one.body).toBe("Zomeractie: 1 opmerking");
    expect(three.collapseId).toBe(one.collapseId);
    expect(three.data).toEqual({ kind: "team", to: "video", id: "v1" });
  });
  it("toont bij feedbacktaken de video en het aantal, nooit de tekst van de interne opmerking", () => {
    const p = teamPush.taskAssigned({ taskId: "t1", title: "Intern: logo is te groot bij 0:12", video: { id: "v1", title: "Zomeractie", open: 2 } });
    expect(p.body).toBe("Zomeractie: 2 opmerkingen");
    expect(`${p.title} ${p.body}`).not.toContain("logo");
    expect(p.collapseId).toBe(teamPush.taskAssigned({ taskId: "t2", title: "x", video: { id: "v1", title: "Zomeractie", open: 3 } }).collapseId);
  });
  it("toont geen bericht uit de teamchat", () => {
    const p = teamPush.teamChat({ roomId: "r1", actor: "Bram", direct: false });
    expect(p.title).toBe("Bram noemde je in de teamchat");
    expect(p.data).toEqual({ kind: "team", to: "room", id: "r1" });
  });
  it("opent bij een gewone taak Mijn dag en bij een klantbericht dat gesprek", () => {
    expect(teamPush.taskAssigned({ taskId: "t1", title: "Offerte sturen", video: null }).data.to).toBe("today");
    expect(teamPush.clientChat({ clientId: "c1", client: "GLU", preview: "Hoi" }).data).toEqual({ kind: "team", to: "klantchat", id: "c1" });
  });
});

describe("herinnering aan een draaidag", () => {
  it("komt de werkdag ervoor", () => {
    expect(reminderDates("2026-12-30")).toEqual(["2026-12-31"]); // woensdag
    expect(reminderDates("2027-01-01")).toEqual(["2027-01-02", "2027-01-03", "2027-01-04"]); // vrijdag
    expect(reminderDates("2027-01-02")).toEqual([]); // zaterdag
  });
  it("noemt dag, tijd en plek", () => {
    expect(shootWhen({ date: "2026-12-31", time: "09:00:00", location: "Hilversum", today: "2026-12-30" })).toBe("morgen om 09:00, Hilversum");
    expect(shootWhen({ date: "2027-01-04", time: null, location: null, today: "2027-01-01" })).toBe("maandag 4 jan");
  });
});
