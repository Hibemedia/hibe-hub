import { describe, expect, it } from "vitest";

import { amsterdamDay, dayLabel, dueLabel, shortTime } from "./team";

describe("team day", () => {
  it("names today, tomorrow and yesterday, and a short date otherwise", () => {
    expect(dueLabel("2026-12-30", "2026-12-30")).toBe("Vandaag");
    expect(dueLabel("2026-12-31", "2026-12-30")).toBe("Morgen");
    expect(dueLabel("2027-01-01", "2026-12-31")).toBe("Morgen");
    expect(dueLabel("2026-12-29", "2026-12-30")).toBe("Gisteren");
    expect(dueLabel("2027-01-05", "2026-12-30")).toMatch(/5 jan/);
    expect(dueLabel(null, "2026-12-30")).toBeNull();
  });
  it("uses the Dutch day, also late in the evening UTC", () => {
    expect(amsterdamDay(new Date("2026-12-30T23:30:00Z"))).toBe("2026-12-31");
    expect(dayLabel("2026-12-30")).toBe("Woensdag 30 december");
    expect(shortTime("09:30:00")).toBe("09:30");
  });
});

import { agendaWeek, weekDays, weekLabel } from "./team";

describe("team agenda", () => {
  it("runs Monday to Sunday, also across the new year", () => {
    const days = weekDays("2026-12-30", 0);
    expect(days[0]).toBe("2026-12-28");
    expect(days[6]).toBe("2027-01-03");
    expect(weekDays("2026-12-30", 1)[0]).toBe("2027-01-04");
    expect(weekLabel(days)).toBe("28 dec – 3 jan");
  });
  it("shows a vacation on every day it covers and shoots first", () => {
    const days = weekDays("2026-12-30", 0);
    const week = agendaWeek(
      days,
      [
        { id: "v", kind: "Vakantie", title: "Bram", start: "2026-12-29", end: "2026-12-30", time: null, detail: null },
        { id: "m", kind: "Afspraak", title: "Weekstart", start: "2026-12-30", end: "2026-12-30", time: "09:00", detail: null },
        { id: "s", kind: "Draaidag", title: "Winterdag", start: "2026-12-30", end: "2026-12-30", time: "13:00", detail: null },
      ],
      "2026-12-30",
    );
    expect(week[1]!.items.map((i) => i.title)).toEqual(["Bram"]);
    expect(week[2]!.items.map((i) => i.title)).toEqual(["Winterdag", "Weekstart", "Bram"]);
    expect(week[2]!.today).toBe(true);
    expect(week[3]!.items).toEqual([]);
  });
});
