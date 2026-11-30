import { addMonths, format } from "date-fns";

import { describeRepeat, getDefaultRecurrence, toOrdinal, toRRule } from "@/utils/recurrence";
import type { RecurrenceConfig, RecurrenceEnd } from "@/utils/recurrence/types";

import { DEFAULT_COUNT, DEFAULT_UNTIL_MONTHS, ENDLESSLY } from "./constants";
import type { EndKind, RepeatPreset } from "./types";

// The usual repeats from `start`, each keeping the end already picked.
export const getFrequencyPresets = (start: Date, end: RecurrenceEnd): RepeatPreset[] => [
  { label: "Daily", hint: null, recurrence: { ...getDefaultRecurrence(start, "daily"), end } },
  {
    label: "Weekly",
    hint: format(start, "EEE"),
    recurrence: { ...getDefaultRecurrence(start, "weekly"), end },
  },
  {
    label: "Monthly",
    hint: toOrdinal(start.getDate()),
    recurrence: { ...getDefaultRecurrence(start, "monthly"), end },
  },
  {
    label: "Yearly",
    hint: format(start, "d MMM"),
    recurrence: { ...getDefaultRecurrence(start, "yearly"), end },
  },
];

export const getWeekdayPreset = (start: Date, end: RecurrenceEnd): RepeatPreset => ({
  label: "Every weekday",
  hint: "Mon – Fri",
  recurrence: { ...getDefaultRecurrence(start, "daily"), skipWeekends: true, end },
});

// The same repeat, whatever its end.
const toRepeatRule = (recurrence: RecurrenceConfig) => toRRule({ ...recurrence, end: ENDLESSLY });

export const isSameRepeat = (left: RecurrenceConfig, right: RecurrenceConfig) =>
  toRepeatRule(left) === toRepeatRule(right);

// The menu's name for a usual repeat ("Weekly (Mon)"), or it in words for a custom one.
export const getRepeatLabel = (recurrence: RecurrenceConfig, start: Date) => {
  const preset = [...getFrequencyPresets(start, ENDLESSLY), getWeekdayPreset(start, ENDLESSLY)].find(
    (option) => isSameRepeat(option.recurrence, recurrence),
  );
  if (!preset) return describeRepeat(recurrence);

  return preset.hint ? `${preset.label} (${preset.hint})` : preset.label;
};

export const getEndLabel = (end: RecurrenceEnd) => {
  if (end.kind === "until") return `Until ${format(end.until, "d MMM yyyy")}`;
  if (end.kind === "count") return end.count === 1 ? "Once" : `${end.count} times`;

  return "Endlessly";
};

// Switching how a repeat ends starts from a sensible end: three months on, or ten times.
export const toEnd = (kind: EndKind, start: Date): RecurrenceEnd => {
  if (kind === "until") return { kind, until: addMonths(start, DEFAULT_UNTIL_MONTHS) };
  if (kind === "count") return { kind, count: DEFAULT_COUNT };

  return ENDLESSLY;
};
