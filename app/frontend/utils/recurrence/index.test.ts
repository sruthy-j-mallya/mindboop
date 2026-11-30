import { describe, expect, it } from "vitest";

import {
  describeRecurrence,
  fromRRule,
  getDefaultRecurrence,
  getFirstOccurrence,
  getNextOccurrences,
  getOccurrences,
  getRecurrenceError,
  toRRule,
} from ".";
import type { RecurrenceConfig } from "./types";

// A Wednesday.
const START = new Date(2026, 11, 2, 9);

const config = (overrides: Partial<RecurrenceConfig>): RecurrenceConfig => ({
  ...getDefaultRecurrence(START),
  ...overrides,
});

const days = (dates: Date[]) => dates.map((date) => `${date.getMonth() + 1}/${date.getDate()}`);

describe("toRRule and fromRRule", () => {
  it.each([
    ["FREQ=DAILY", config({ frequency: "daily" })],
    [
      "FREQ=DAILY;INTERVAL=3;BYDAY=MO,TU,WE,TH,FR",
      config({ frequency: "daily", interval: 3, skipWeekends: true }),
    ],
    ["FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,WE", config({ weekdays: ["WE", "MO"], interval: 2 })],
    ["FREQ=MONTHLY;BYMONTHDAY=1,15,-1", config({ frequency: "monthly", monthDays: [-1, 15, 1] })],
    [
      "FREQ=MONTHLY;BYMONTHDAY=15;BYDAY=MO,TU,WE,TH,FR",
      config({ frequency: "monthly", monthDays: [15], skipWeekends: true }),
    ],
    [
      "FREQ=MONTHLY;BYDAY=MO,TU,WE,TH,FR;BYSETPOS=-1",
      config({ frequency: "monthly", monthMode: "position", position: -1, positionDay: "workday" }),
    ],
    [
      "FREQ=MONTHLY;BYDAY=MO;BYSETPOS=5",
      config({ frequency: "monthly", monthMode: "position", position: 5, positionDay: "MO" }),
    ],
    ["FREQ=YEARLY;BYMONTH=3;BYMONTHDAY=14", config({ frequency: "yearly", month: 3, monthDays: [14] })],
    [
      "FREQ=YEARLY;BYMONTH=11;BYDAY=TH;BYSETPOS=4",
      config({ frequency: "yearly", month: 11, monthMode: "position", position: 4, positionDay: "TH" }),
    ],
    ["FREQ=WEEKLY;BYDAY=WE;COUNT=5", config({ end: { kind: "count", count: 5 } })],
  ])("writes %s and reads it back", (rule, recurrence) => {
    expect(toRRule(recurrence)).toBe(rule);
    expect(toRRule(fromRRule(rule, START))).toBe(rule);
  });

  it("ends a series at the end of its last day where the user is", () => {
    const rule = toRRule(config({ end: { kind: "until", until: new Date(2026, 11, 31) } }));
    const { end } = fromRRule(rule, START);

    expect(rule).toMatch(/;UNTIL=\d{8}T\d{6}Z$/);
    expect(end.kind === "until" && end.until.getTime()).toBe(new Date(2026, 11, 31, 23, 59, 59).getTime());
  });

  it("fills what a rule leaves open from the start", () => {
    expect(fromRRule("FREQ=WEEKLY", START).weekdays).toEqual(["WE"]);
  });
});

describe("getOccurrences", () => {
  it("lists a series' dates in a range, less the skipped ones", () => {
    const series = { rule: "FREQ=WEEKLY;BYDAY=WE,FR", anchor: START, skipped: [new Date(2026, 11, 4, 9)] };

    expect(days(getOccurrences(series, new Date(2026, 11, 1), new Date(2026, 11, 12)))).toEqual([
      "12/2",
      "12/9",
      "12/11",
    ]);
  });

  it("keeps the time of day across daylight saving", () => {
    const series = { rule: "FREQ=DAILY", anchor: new Date(2027, 2, 1, 9) };
    const occurrences = getOccurrences(series, new Date(2027, 2, 1), new Date(2027, 3, 30));

    expect(occurrences.every((date) => date.getHours() === 9)).toBe(true);
  });

  it("finds the last workday of each month", () => {
    const series = { rule: "FREQ=MONTHLY;BYDAY=MO,TU,WE,TH,FR;BYSETPOS=-1", anchor: START };

    expect(days(getNextOccurrences(series, START, 3))).toEqual(["12/31", "1/29", "2/26"]);
  });

  it("skips months without a fifth Monday", () => {
    const series = { rule: "FREQ=MONTHLY;BYDAY=MO;BYSETPOS=5", anchor: START };

    expect(days(getNextOccurrences(series, START, 2))).toEqual(["3/29", "5/31"]);
  });

  it("drops weekend dates when weekends are skipped", () => {
    const series = { rule: "FREQ=MONTHLY;BYMONTHDAY=5;BYDAY=MO,TU,WE,TH,FR", anchor: START };

    // 5 Dec 2026 is a Saturday.
    expect(days(getNextOccurrences(series, START, 2))).toEqual(["1/5", "2/5"]);
  });

  it("stops at the count", () => {
    expect(getNextOccurrences({ rule: "FREQ=DAILY;COUNT=2", anchor: START }, START, 5)).toHaveLength(2);
  });
});

describe("getFirstOccurrence", () => {
  it("moves the start to the series' first date", () => {
    expect(getFirstOccurrence("FREQ=WEEKLY;BYDAY=FR", START)).toEqual(new Date(2026, 11, 4, 9));
    expect(getFirstOccurrence("FREQ=WEEKLY;BYDAY=WE", START)).toEqual(START);
  });
});

describe("describeRecurrence", () => {
  it.each([
    [config({ frequency: "daily" }), "Every day"],
    [config({ frequency: "daily", skipWeekends: true }), "Every weekday"],
    [config({ frequency: "daily", interval: 2, skipWeekends: true }), "Every 2 days, weekdays only"],
    [config({ weekdays: ["WE", "MO"], interval: 2 }), "Every 2 weeks on Mon and Wed"],
    [config({ weekdays: ["MO", "TU", "WE", "TH", "FR"] }), "Every week on weekdays"],
    [config({ frequency: "monthly", monthDays: [1, 22, -1] }), "Every month on the 1st, 22nd and last day"],
    [
      config({ frequency: "monthly", monthMode: "position", position: -1, positionDay: "workday" }),
      "Every month on the last workday",
    ],
    [config({ frequency: "yearly", month: 3, monthDays: [14] }), "Every year on 14 March"],
    [
      config({ frequency: "yearly", month: 11, monthMode: "position", position: 4, positionDay: "TH" }),
      "Every year on the fourth Thursday of November",
    ],
    [config({ end: { kind: "count", count: 3 } }), "Every week on Wed, 3 times"],
    [config({ end: { kind: "until", until: new Date(2027, 0, 9) } }), "Every week on Wed, until 9 Jan 2027"],
  ])("describes %o as %s", (recurrence, description) => {
    expect(describeRecurrence(recurrence)).toBe(description);
  });
});

describe("getRecurrenceError", () => {
  it("needs a weekday or a day to repeat on", () => {
    expect(getRecurrenceError(config({ weekdays: [] }))).toBe("Pick at least one weekday");
    expect(getRecurrenceError(config({ frequency: "monthly", monthDays: [] }))).toBe("Pick at least one day");
    expect(getRecurrenceError(config({}))).toBeNull();
  });
});
