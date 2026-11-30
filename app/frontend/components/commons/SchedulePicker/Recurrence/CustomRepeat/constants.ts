import { format } from "date-fns";

import { getFrequencyUnit, getPositionDayLabel, getPositionLabel } from "@/utils/recurrence";
import { FREQUENCIES, POSITION_DAYS, POSITIONS } from "@/utils/recurrence/constants";

const capitalize = (text: string) => `${text[0].toUpperCase()}${text.slice(1)}`;

export const FREQUENCY_OPTIONS = FREQUENCIES.map((frequency) => ({
  value: frequency,
  unit: capitalize(getFrequencyUnit(frequency)),
}));

export const POSITION_OPTIONS = POSITIONS.map((position) => ({
  value: String(position),
  label: capitalize(getPositionLabel(position)),
}));

export const WORKDAY_OPTIONS = POSITIONS.map((position) => ({
  value: String(position),
  label: `${capitalize(getPositionLabel(position))} workday`,
}));

// "On the" picks a weekday, any day or a weekend day; workdays have their own tab.
export const POSITION_DAY_OPTIONS = POSITION_DAYS.filter((day) => day !== "workday").map((day) => ({
  value: day,
  label: capitalize(getPositionDayLabel(day)),
}));

export const MONTH_OPTIONS = Array.from({ length: 12 }, (_, index) => ({
  value: String(index + 1),
  label: format(new Date(2000, index, 1), "MMMM"),
}));

export const MONTH_DAYS = Array.from({ length: 31 }, (_, index) => index + 1);

// A leap year, so a yearly repeat can fall on 29 February (it then repeats only in leap years).
export const LEAP_YEAR = 2000;

// The tabs of a monthly repeat; a yearly one has the first two.
export const EACH_TAB = "each";

export const ON_THE_TAB = "onThe";

export const WORKDAY_TAB = "workday";

// A narrow select, so two fit side by side.
export const SELECT_TRIGGER_CLASS_NAME = "h-8 w-full min-w-0 bg-input-background";

// A round day or weekday to pick, filled once picked.
export const ROUND_OPTION_CLASS_NAME = "size-8 rounded-full p-0 text-sm font-normal";

export const PICKED_ROUND_OPTION_CLASS_NAME =
  "bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground dark:hover:bg-primary";
