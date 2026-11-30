export const FREQUENCIES = ["daily", "weekly", "monthly", "yearly"] as const;

export const WEEKDAY_CODES = ["MO", "TU", "WE", "TH", "FR", "SA", "SU"] as const;

export const WORKDAY_CODES = ["MO", "TU", "WE", "TH", "FR"] as const;

export const WEEKEND_CODES = ["SA", "SU"] as const;

export const POSITION_DAYS = [...WEEKDAY_CODES, "day", "workday", "weekendDay"] as const;

// "The fifth Monday" skips months without one.
export const POSITIONS = [1, 2, 3, 4, 5, -1] as const;

export const LAST = -1;

export const MAX_INTERVAL = 99;

export const MAX_COUNT = 999;

export const FREQUENCY_UNITS = new Map<string, string>([
  ["daily", "day"],
  ["weekly", "week"],
  ["monthly", "month"],
  ["yearly", "year"],
]);

export const RRULE_FREQUENCIES = {
  daily: "DAILY",
  weekly: "WEEKLY",
  monthly: "MONTHLY",
  yearly: "YEARLY",
} as const;

export const WEEKDAY_LABELS = new Map<string, string>([
  ["MO", "Monday"],
  ["TU", "Tuesday"],
  ["WE", "Wednesday"],
  ["TH", "Thursday"],
  ["FR", "Friday"],
  ["SA", "Saturday"],
  ["SU", "Sunday"],
]);

export const POSITION_DAY_LABELS = new Map<string, string>([
  ...WEEKDAY_LABELS,
  ["day", "day"],
  ["workday", "workday"],
  ["weekendDay", "weekend day"],
]);

export const POSITION_LABELS = new Map<number, string>([
  [1, "first"],
  [2, "second"],
  [3, "third"],
  [4, "fourth"],
  [5, "fifth"],
  [LAST, "last"],
]);

// rrule.js `between` would expand a daily series over a three-year Year view: plenty, but bounded.
export const MAX_OCCURRENCES = 1200;
