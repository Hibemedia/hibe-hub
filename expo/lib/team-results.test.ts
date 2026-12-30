import { describe, expect, test } from "bun:test";

import { orderClients, pct, updatedText } from "./team-results";

const rows = [
  { name: "Apollo", views: 500, change: -40 },
  { name: "Bakkerij", views: 900, change: 12 },
  { name: "Cafe", views: null, change: null },
  { name: "Drukkerij", views: 100, change: 80 },
  { name: "Echo", views: 300, change: null },
];
const names = (list: { name: string }[]) => list.map((r) => r.name);

describe("orderClients", () => {
  test("by views, a client without figures last", () => {
    expect(names(orderClients(rows, "views", ""))).toEqual(["Bakkerij", "Apollo", "Echo", "Drukkerij", "Cafe"]);
  });
  test("biggest riser first; nothing to compare goes last", () => {
    expect(names(orderClients(rows, "rising", ""))).toEqual(["Drukkerij", "Bakkerij", "Apollo", "Cafe", "Echo"]);
  });
  test("biggest faller first", () => {
    expect(names(orderClients(rows, "falling", ""))).toEqual(["Apollo", "Bakkerij", "Drukkerij", "Cafe", "Echo"]);
  });
  test("search on a part of the name, whatever the case", () => {
    expect(names(orderClients(rows, "views", " AKK "))).toEqual(["Bakkerij"]);
  });
});

test("pct", () => {
  expect(pct(12.34)).toBe("+12%");
  expect(pct(-4.26)).toBe("−4,3%");
  expect(pct(0)).toBe("0%");
});

test("updatedText", () => {
  const now = new Date(2026, 11, 30, 15, 0);
  expect(updatedText(new Date(2026, 11, 30, 7, 31).toISOString(), now)).toBe("Bijgewerkt vandaag om 07:31");
  expect(updatedText(new Date(2026, 11, 29, 19, 5).toISOString(), now)).toBe("Bijgewerkt gisteren om 19:05");
  expect(updatedText(new Date(2026, 11, 20, 7, 30).toISOString(), now)).toBe("Bijgewerkt op 20 dec om 07:30");
  expect(updatedText(null, now)).toBe("Nog niet bijgewerkt");
});
