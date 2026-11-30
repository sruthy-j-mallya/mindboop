import { endOfDay, format } from "date-fns";
import { RRule } from "rrule";

import {
  FREQUENCY_UNITS,
  LAST,
  MAX_OCCURRENCES,
  POSITION_DAY_LABELS,
  POSITION_LABELS,
  RRULE_FREQUENCIES,
  WEEKDAY_CODES,
  WEEKDAY_LABELS,
  WEEKEND_CODES,
  WORKDAY_CODES,
} from "./constants";
import type { Frequency, PositionDay, RecurrenceConfig, RecurrenceEnd, Series, WeekdayCode } from "./types";

// Repeats are stored as RFC 5545 RRULEs (without DTSTART), read in the browser's time zone, as Task's Recurring
// concern reads them in the one saved with the task.

const toWeekdayCode = (date: Date): WeekdayCode => WEEKDAY_CODES[(date.getDay() + 6) % 7];

const sortWeekdays = (codes: readonly WeekdayCode[]) => WEEKDAY_CODES.filter((code) => codes.includes(code));

const isSameList = (left: readonly string[], right: readonly string[]) =>
  left.length === right.length && left.every((item) => right.includes(item));

// The last day of a month counts from its end.
const toPosition = (date: Date) => {
  const isLastWeek =
    new Date(date.getFullYear(), date.getMonth(), date.getDate() + 7).getMonth() !== date.getMonth();

  return isLastWeek ? LAST : Math.ceil(date.getDate() / 7);
};

// A repeat to start from: every week (or the given frequency) on `start`'s day.
export const getDefaultRecurrence = (start: Date, frequency: Frequency = "weekly"): RecurrenceConfig => ({
  frequency,
  interval: 1,
  weekdays: [toWeekdayCode(start)],
  monthMode: "days",
  monthDays: [start.getDate()],
  position: toPosition(start),
  positionDay: toWeekdayCode(start),
  month: start.getMonth() + 1,
  skipWeekends: false,
  end: { kind: "never" },
});

const getPositionDayCodes = (positionDay: PositionDay): readonly WeekdayCode[] => {
  if (positionDay === "day") return WEEKDAY_CODES;
  if (positionDay === "workday") return WORKDAY_CODES;
  if (positionDay === "weekendDay") return WEEKEND_CODES;

  return [positionDay];
};

const toPositionDay = (codes: readonly WeekdayCode[]): PositionDay => {
  if (codes.length === 1) return codes[0];
  if (isSameList(codes, WORKDAY_CODES)) return "workday";
  if (isSameList(codes, WEEKEND_CODES)) return "weekendDay";

  return "day";
};

// "20261231T045959Z": the end of the `until` day where the user is.
const formatUntil = (until: Date) =>
  endOfDay(until)
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}/, "");

const parseUntil = (value: string) =>
  new Date(
    Date.UTC(
      Number(value.slice(0, 4)),
      Number(value.slice(4, 6)) - 1,
      Number(value.slice(6, 8)),
      Number(value.slice(9, 11)),
      Number(value.slice(11, 13)),
      Number(value.slice(13, 15)),
    ),
  );

// The last day sorts after every date.
const toSortKey = (day: number) => (day === LAST ? Number.MAX_SAFE_INTEGER : day);

const sortMonthDays = (days: number[]) =>
  [...new Set(days)].sort((left, right) => toSortKey(left) - toSortKey(right));

const getDayParts = (config: RecurrenceConfig): string[] => {
  const { frequency, weekdays, monthMode, monthDays, position, positionDay, month, skipWeekends } = config;
  const positionParts = [`BYDAY=${getPositionDayCodes(positionDay).join(",")}`, `BYSETPOS=${position}`];
  const weekdayFilter = skipWeekends ? [`BYDAY=${WORKDAY_CODES.join(",")}`] : [];

  switch (frequency) {
    case "daily":
      return weekdayFilter;
    case "weekly":
      return [`BYDAY=${sortWeekdays(weekdays).join(",")}`];
    case "monthly":
      return monthMode === "days"
        ? [`BYMONTHDAY=${sortMonthDays(monthDays).join(",")}`, ...weekdayFilter]
        : positionParts;
    case "yearly":
      return [`BYMONTH=${month}`, ...(monthMode === "days" ? [`BYMONTHDAY=${monthDays[0]}`] : positionParts)];
  }
};

const getEndParts = (end: RecurrenceEnd) => {
  if (end.kind === "until") return [`UNTIL=${formatUntil(end.until)}`];
  if (end.kind === "count") return [`COUNT=${end.count}`];

  return [];
};

export const toRRule = (config: RecurrenceConfig) =>
  [
    `FREQ=${RRULE_FREQUENCIES[config.frequency]}`,
    ...(config.interval > 1 ? [`INTERVAL=${config.interval}`] : []),
    ...getDayParts(config),
    ...getEndParts(config.end),
  ].join(";");

const parseParts = (rule: string) =>
  new Map(
    rule
      .toUpperCase()
      .split(";")
      .map((part) => part.split("=") as [string, string]),
  );

const toFrequency = (value = "") =>
  (Object.entries(RRULE_FREQUENCIES).find(([, code]) => code === value)?.[0] ?? "weekly") as Frequency;

const parseEnd = (parts: Map<string, string>): RecurrenceEnd => {
  const until = parts.get("UNTIL");
  if (until) return { kind: "until", until: parseUntil(until) };

  const count = parts.get("COUNT");

  return count ? { kind: "count", count: Number(count) } : { kind: "never" };
};

// A saved rule back into the picker's fields. Whatever the rule leaves open comes from `start`.
export const fromRRule = (rule: string, start: Date): RecurrenceConfig => {
  const parts = parseParts(rule);
  const frequency = toFrequency(parts.get("FREQ"));
  const byDay = (parts.get("BYDAY")?.split(",") ?? []) as WeekdayCode[];
  const monthDays = parts.get("BYMONTHDAY")?.split(",").map(Number);
  const position = parts.get("BYSETPOS");
  const month = parts.get("BYMONTH");
  const defaults = getDefaultRecurrence(start, frequency);

  return {
    ...defaults,
    interval: Number(parts.get("INTERVAL") ?? 1),
    ...(frequency === "weekly" && byDay.length > 0 && { weekdays: byDay }),
    ...(monthDays && { monthMode: "days", monthDays }),
    ...(position && { monthMode: "position", position: Number(position), positionDay: toPositionDay(byDay) }),
    ...(month && { month: Number(month) }),
    skipWeekends: (frequency === "daily" || !!monthDays) && isSameList(byDay, WORKDAY_CODES),
    end: parseEnd(parts),
  };
};

// rrule.js works in UTC. Times go in and come out as their wall-clock time "in UTC", so a series keeps its local time
// across daylight saving (9am stays 9am).
const toFloating = (date: Date) =>
  new Date(
    Date.UTC(
      date.getFullYear(),
      date.getMonth(),
      date.getDate(),
      date.getHours(),
      date.getMinutes(),
      date.getSeconds(),
    ),
  );

const fromFloating = (date: Date) =>
  new Date(
    date.getUTCFullYear(),
    date.getUTCMonth(),
    date.getUTCDate(),
    date.getUTCHours(),
    date.getUTCMinutes(),
    date.getUTCSeconds(),
  );

const toRRuleObject = ({ rule, anchor }: Pick<Series, "rule" | "anchor">) => {
  const options = RRule.parseString(rule.toUpperCase());

  return new RRule({
    ...options,
    dtstart: toFloating(anchor),
    // UNTIL is a real UTC time; as a floating one it is the same moment on the wall clock.
    ...(options.until && { until: toFloating(options.until) }),
  });
};

const isSkipped = (date: Date, skipped: Date[] = []) =>
  skipped.some((skippedDate) => skippedDate.getTime() === date.getTime());

// The series' occurrences from `from` to `to` (both included), less the skipped ones.
export const getOccurrences = (series: Series, from: Date, to: Date) => {
  const occurrences = toRRuleObject(series)
    .between(toFloating(from), toFloating(to), true, (_, index) => index < MAX_OCCURRENCES)
    .map(fromFloating);

  return occurrences.filter((date) => !isSkipped(date, series.skipped));
};

// The first `count` occurrences from `from` on (included), less the skipped ones.
export const getNextOccurrences = (series: Series, from: Date, count: number) => {
  const occurrences: Date[] = [];
  toRRuleObject(series).all((date, index) => {
    const local = fromFloating(date);
    if (local >= from && !isSkipped(local, series.skipped)) occurrences.push(local);

    return occurrences.length < count && index < MAX_OCCURRENCES;
  });

  return occurrences;
};

// Where a series set from `start` begins: `start` itself, or its first date after it ("every Wednesday" picked on a
// Monday starts on the Wednesday). Null when the rule has no dates from there.
export const getFirstOccurrence = (rule: string, start: Date) =>
  getNextOccurrences({ rule, anchor: start }, start, 1)[0] ?? null;

const pluralize = (count: number, unit: string) => (count === 1 ? unit : `${count} ${unit}s`);

// "1st", "22nd", or "last day".
export const toOrdinal = (day: number) => {
  if (day === LAST) return "last day";

  const suffixes: Record<string, string> = { one: "st", two: "nd", few: "rd", other: "th" };

  return `${day}${suffixes[new Intl.PluralRules("en", { type: "ordinal" }).select(day)]}`;
};

const toSentenceList = (items: string[]) =>
  items.length <= 1 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;

export const getWeekdayLabel = (code: WeekdayCode) => WEEKDAY_LABELS.get(code) ?? code;

export const getPositionLabel = (position: number) => POSITION_LABELS.get(position) ?? String(position);

export const getPositionDayLabel = (positionDay: PositionDay) =>
  POSITION_DAY_LABELS.get(positionDay) ?? positionDay;

export const getFrequencyUnit = (frequency: Frequency) => FREQUENCY_UNITS.get(frequency) ?? frequency;

const shortWeekday = (code: WeekdayCode) => getWeekdayLabel(code).slice(0, 3);

const monthName = (month: number) => format(new Date(2000, month - 1, 1), "MMMM");

const describePosition = ({ position, positionDay }: RecurrenceConfig) =>
  `the ${getPositionLabel(position)} ${getPositionDayLabel(positionDay)}`;

const describeYearDay = (day: number, month: number) =>
  day === LAST ? `the last day of ${monthName(month)}` : `${day} ${monthName(month)}`;

const describeCount = (count: number) => (count === 1 ? "once" : `${count} times`);

const describeDays = (config: RecurrenceConfig) => {
  const { frequency, weekdays, monthMode, monthDays, month, skipWeekends } = config;
  const weekdaysOnly = skipWeekends ? ", weekdays only" : "";

  switch (frequency) {
    case "daily":
      return weekdaysOnly;
    case "weekly":
      return isSameList(weekdays, WORKDAY_CODES)
        ? " on weekdays"
        : ` on ${toSentenceList(sortWeekdays(weekdays).map(shortWeekday))}`;
    case "monthly":
      return monthMode === "days"
        ? ` on the ${toSentenceList(sortMonthDays(monthDays).map(toOrdinal))}${weekdaysOnly}`
        : ` on ${describePosition(config)}`;
    case "yearly":
      return monthMode === "days"
        ? ` on ${describeYearDay(monthDays[0], month)}`
        : ` on ${describePosition(config)} of ${monthName(month)}`;
  }
};

export const describeEnd = (end: RecurrenceEnd) => {
  if (end.kind === "until") return `, until ${format(end.until, "d MMM yyyy")}`;
  if (end.kind === "count") return `, ${describeCount(end.count)}`;

  return "";
};

// How often it repeats, without when it ends: "Every weekday", "Every 2 weeks on Mon and Wed".
export const describeRepeat = (config: RecurrenceConfig) => {
  const { frequency, interval, skipWeekends } = config;

  return frequency === "daily" && skipWeekends && interval === 1
    ? "Every weekday"
    : `Every ${pluralize(interval, getFrequencyUnit(frequency))}${describeDays(config)}`;
};

// "Every month on the last workday, 6 times".
export const describeRecurrence = (config: RecurrenceConfig) =>
  `${describeRepeat(config)}${describeEnd(config.end)}`;

// Why a repeat can't be saved, or null.
export const getRecurrenceError = ({ frequency, weekdays, monthMode, monthDays, end }: RecurrenceConfig) => {
  if (frequency === "weekly" && weekdays.length === 0) return "Pick at least one weekday";
  if (frequency === "monthly" && monthMode === "days" && monthDays.length === 0)
    return "Pick at least one day";
  if (end.kind === "count" && (Number.isNaN(end.count) || end.count < 1)) return "Repeat at least once";

  return null;
};

// The browser's time zone, saved with a repeat so the server reads the rule where the user is.
export const getTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
