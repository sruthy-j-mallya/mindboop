import type { WeekStartsOn } from "@/apis/types";
import { getDefaultRecurrence } from "@/utils/recurrence";
import { MAX_COUNT, MAX_INTERVAL, WEEKDAY_CODES } from "@/utils/recurrence/constants";
import type { RecurrenceConfig } from "@/utils/recurrence/types";

import { EACH_TAB, ON_THE_TAB, WORKDAY_TAB } from "./constants";

// Adds `item`, or takes it away when it's there.
export const toggleItem = <T>(items: T[], item: T) =>
  items.includes(item) ? items.filter((existing) => existing !== item) : [...items, item];

// Mon–Sun, from the day the user's week starts on.
export const getWeekdayOrder = (weekStartsOn: WeekStartsOn) =>
  Array.from({ length: 7 }, (_, index) => WEEKDAY_CODES[(weekStartsOn + index + 6) % 7]);

// A typed number, kept between 1 and `max` (1 while the field is being cleared).
const clampCount = (value: string, max: number) => Math.min(Math.max(Math.trunc(Number(value)) || 1, 1), max);

export const toInterval = (value: string) => clampCount(value, MAX_INTERVAL);

export const toCount = (value: string) => clampCount(value, MAX_COUNT);

// Which tab a monthly or yearly repeat shows: dates ("Each"), a weekday's place ("On the"), or a workday's.
export const getMonthTab = ({ monthMode, positionDay }: RecurrenceConfig) => {
  if (monthMode === "days") return EACH_TAB;

  return positionDay === "workday" ? WORKDAY_TAB : ON_THE_TAB;
};

// Switching tabs keeps the dates and the place picked, and gives "On the" the start's weekday back from Workday.
export const setMonthTab = (recurrence: RecurrenceConfig, tab: string, start: Date): RecurrenceConfig => {
  if (tab === EACH_TAB) return { ...recurrence, monthMode: "days" };
  if (tab === WORKDAY_TAB) return { ...recurrence, monthMode: "position", positionDay: "workday" };

  const positionDay =
    recurrence.positionDay === "workday" ? getDefaultRecurrence(start).positionDay : recurrence.positionDay;

  return { ...recurrence, monthMode: "position", positionDay };
};
