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
