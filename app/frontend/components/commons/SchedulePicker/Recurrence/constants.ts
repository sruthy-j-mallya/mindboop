import type { RecurrenceEnd } from "@/utils/recurrence/types";

export const ENDLESSLY: RecurrenceEnd = { kind: "never" };

export const END_TABS = [
  { value: "never", label: "Never" },
  { value: "until", label: "On a date" },
  { value: "count", label: "After" },
] as const;

export const DEFAULT_COUNT = 10;

// A new end date is this many months after the start.
export const DEFAULT_UNTIL_MONTHS = 3;
