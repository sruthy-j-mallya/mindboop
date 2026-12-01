import { describe, expect, it } from "vitest";

import type { Routine } from "@/apis/types";

import { buildLogTimePayload, formatLoggedDays, formatLoggedRange, matchRoutines } from "./utils";

const RANGE = { start: new Date(2026, 10, 12, 9, 15), end: new Date(2026, 10, 12, 10) };

describe("buildLogTimePayload", () => {
  it("links the time to a task when one is picked", () => {
    expect(
      buildLogTimePayload({
        title: "Emails",
        link: { kind: "task", id: "task-1", title: "Inbox zero" },
        ...RANGE,
      }),
    ).toEqual({
      mode: "manual",
      startedAt: RANGE.start.toISOString(),
      completedAt: RANGE.end.toISOString(),
      taskId: "task-1",
    });
  });

  it("logs the time on a routine when one is picked", () => {
    expect(
      buildLogTimePayload({
        title: "Morning",
        link: { kind: "routine", id: "routine-1", title: "Morning pages", emoji: "📝" },
        ...RANGE,
      }),
    ).toEqual({
      mode: "manual",
      startedAt: RANGE.start.toISOString(),
      completedAt: RANGE.end.toISOString(),
      routineId: "routine-1",
    });
  });

  it("saves a title of its own otherwise", () => {
    expect(buildLogTimePayload({ title: "Emails", link: null, ...RANGE })).toMatchObject({ title: "Emails" });
  });

  it("saves nothing without either", () => {
    expect(buildLogTimePayload({ title: "", link: null, ...RANGE })).toBeNull();
  });
});

describe("formatLoggedRange", () => {
  it("names the day once for a range inside it", () => {
    expect(formatLoggedRange(RANGE, "12h")).toBe("Thu, 12 Nov, 9:15 – 10am");
    expect(formatLoggedRange(RANGE, "24h")).toBe("Thu, 12 Nov, 09:15 – 10:00");
  });
});

describe("formatLoggedDays", () => {
  it("names the day once for a range inside it", () => {
    expect(formatLoggedDays(RANGE)).toBe("Thu, 12 Nov");
  });

  it("names both days for a range across midnight", () => {
    const range = { start: new Date(2026, 10, 12, 23, 30), end: new Date(2026, 10, 13, 0, 30) };

    expect(formatLoggedDays(range)).toBe("Thu, 12 Nov – Fri, 13 Nov");
  });
});

describe("matchRoutines", () => {
  const routines = [
    { id: "r1", title: "Morning pages", archivedAt: null },
    { id: "r2", title: "Evening walk", archivedAt: null },
    { id: "r3", title: "Morning run", archivedAt: "2026-11-30T10:00:00Z" },
  ] as Routine[];

  it("matches active routines by title, ignoring case", () => {
    expect(matchRoutines(routines, " MORNING ").map(({ id }) => id)).toEqual(["r1"]);
  });

  it("matches nothing for a blank term", () => {
    expect(matchRoutines(routines, "  ")).toEqual([]);
  });
});
