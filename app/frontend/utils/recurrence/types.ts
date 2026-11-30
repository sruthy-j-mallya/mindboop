import type { FREQUENCIES, POSITION_DAYS, WEEKDAY_CODES } from "./constants";

export type Frequency = (typeof FREQUENCIES)[number];

// RFC 5545 weekday codes, Monday first.
export type WeekdayCode = (typeof WEEKDAY_CODES)[number];

// What "the first/last …" of a month counts: one weekday, any day, a workday (Mon–Fri) or a weekend day.
export type PositionDay = (typeof POSITION_DAYS)[number];

export type RecurrenceEnd =
  { kind: "never" } | { kind: "until"; until: Date } | { kind: "count"; count: number };

// A repeat as the schedule picker edits it. Each frequency reads only its own fields, so switching frequency and back
// keeps what was picked:
// - daily: `skipWeekends`
// - weekly: `weekdays`
// - monthly: `monthMode` "days" (`monthDays`, -1 for the last day, and `skipWeekends`) or "position" (`position`
//   1–5 or -1 for the last, of `positionDay`)
// - yearly: `month`, then `monthDays[0]` ("days") or `position` + `positionDay` ("position")
export type RecurrenceConfig = {
  frequency: Frequency;
  interval: number;
  weekdays: WeekdayCode[];
  monthMode: "days" | "position";
  monthDays: number[];
  position: number;
  positionDay: PositionDay;
  month: number;
  skipWeekends: boolean;
  end: RecurrenceEnd;
};

// What a task's series needs to be expanded: the rule, where it was set from, and the starts skipped.
export type Series = { rule: string; anchor: Date; skipped?: Date[] };
