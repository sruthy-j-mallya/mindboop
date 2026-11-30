import {
  addDays,
  addHours,
  addMilliseconds,
  addWeeks,
  endOfMonth,
  format,
  isBefore,
  isSameDay,
  parseISO,
  set,
  setHours,
  startOfDay,
  startOfHour,
  startOfMonth,
  startOfWeek,
  subDays,
} from "date-fns";

import type { TimeFormat, UpdateTaskPayload, WeekStartsOn } from "@/apis/types";
import { MINUTES_PER_HOUR } from "@/constants";
import { formatTime, getEarliestTaskStart } from "@/utils/dateTime";
import {
  fromRRule,
  getFirstOccurrence,
  getOccurrences,
  getRecurrenceError,
  getTimeZone,
  toRRule,
} from "@/utils/recurrence";

import {
  DEFAULT_START_HOUR,
  END_BEFORE_START_ERROR,
  NO_DATES_ERROR,
  START_IN_PAST_ERROR,
  TIME_INPUT_FORMAT,
  TIME_SLOT_MINUTES,
  TIME_SLOTS,
  TIME_TEXT_PATTERN,
} from "./constants";
import type { Schedule, ScheduleDraft } from "./types";

export const toTimeInputValue = (date: Date) => format(date, TIME_INPUT_FORMAT);

// Moves `date` to `day`, keeping its time of day.
export const withDay = (date: Date, day: Date) =>
  set(date, { year: day.getFullYear(), month: day.getMonth(), date: day.getDate() });

// Sets `date`'s time of day from an "HH:mm" value.
export const withTime = (date: Date, time: string) => {
  const [hours, minutes] = time.split(":").map(Number);

  return set(date, { hours, minutes, seconds: 0, milliseconds: 0 });
};

// "15:30" → "3:30pm", or as is on the 24-hour clock.
export const toTimeLabel = (time: string, timeFormat: TimeFormat) =>
  formatTime(withTime(new Date(), time), timeFormat);

// The half-hour slot a "HH:mm" time falls in (3:45 PM → the 3:30 PM slot).
export const toTimeSlotIndex = (time: string) => {
  const [hours, minutes] = time.split(":").map(Number);

  return Math.floor((hours * MINUTES_PER_HOUR + minutes) / TIME_SLOT_MINUTES);
};

// A 12-hour hour with am/pm becomes 0–23; without one it is already on the 24-hour clock.
const toHours = (hour: number, meridiem?: string) => {
  if (!meridiem) return hour < 24 ? hour : null;
  if (hour < 1 || hour > 12) return null;

  return (hour % 12) + (meridiem.toLowerCase() === "p" ? 12 : 0);
};

// A typed time as "HH:mm", or null when it isn't one.
export const parseTimeText = (text: string) => {
  const match = TIME_TEXT_PATTERN.exec(text.trim());
  if (!match) return null;

  const [, hourText, minuteText = "0", meridiem, meridiemM] = match;
  if (meridiemM && !meridiem) return null;

  const hours = toHours(Number(hourText), meridiem);
  const minutes = Number(minuteText);
  if (hours === null || minutes >= MINUTES_PER_HOUR) return null;

  return format(new Date(2000, 0, 1, hours, minutes), TIME_INPUT_FORMAT);
};

// The first slot at or after `minTime`, past the last one when none is left. "HH:mm" strings sort as times.
export const getFirstSlotIndex = (minTime?: string) => {
  if (!minTime) return 0;

  const index = TIME_SLOTS.findIndex((slot) => slot >= minTime);

  return index === -1 ? TIME_SLOTS.length : index;
};

// Callback refs for the time picker's list. Module-level so React attaches them once, not on every render.
export const scrollIntoViewIfNeeded = (option: HTMLElement | null) =>
  option?.scrollIntoView?.({ block: "nearest" });

export const centerSelectedOption = (list: HTMLElement | null) => {
  const option = list?.querySelector<HTMLElement>('[aria-selected="true"], [data-active="true"]');
  if (!list || !option) return;

  list.scrollTop = option.offsetTop - (list.clientHeight - option.offsetHeight) / 2;
};

// Moves the start and the end together, so a duration keeps its length.
export const moveStart = (draft: ScheduleDraft, startsAt: Date): ScheduleDraft => ({
  ...draft,
  startsAt,
  endsAt: addMilliseconds(draft.endsAt, startsAt.getTime() - draft.startsAt.getTime()),
});

const getDefaultStart = (day: Date, now: number) => {
  const nextHour = startOfHour(addHours(now, 1));
  if (isSameDay(day, now) && isSameDay(nextHour, now)) return nextHour;

  return setHours(startOfDay(day), DEFAULT_START_HOUR);
};

export const setAllDay = (draft: ScheduleDraft, isAllDay: boolean, now: number): ScheduleDraft => {
  if (isAllDay) {
    return { ...draft, isAllDay, startsAt: startOfDay(draft.startsAt), endsAt: startOfDay(draft.endsAt) };
  }

  const startsAt = getDefaultStart(draft.startsAt, now);
  const endsAt = addHours(startsAt, 1);
  // A slot over several days keeps its last day.
  const isMultiDay = isBefore(startOfDay(draft.startsAt), startOfDay(draft.endsAt));

  return { ...draft, isAllDay, startsAt, endsAt: isMultiDay ? withDay(endsAt, draft.endsAt) : endsAt };
};

// The Date tab's time: an "HH:mm" value sets it, an empty one makes the date all day.
export const setDateTime = (draft: ScheduleDraft, time: string): ScheduleDraft => {
  if (!time) return moveStart({ ...draft, isAllDay: true }, startOfDay(draft.startsAt));

  return moveStart({ ...draft, isAllDay: false }, withTime(draft.startsAt, time));
};

// Switching to Duration gives a date without a usable end one: the same day when all day, an hour when timed.
export const setIsDuration = (draft: ScheduleDraft, isDuration: boolean): ScheduleDraft => {
  if (!isDuration || isBefore(draft.startsAt, draft.endsAt)) return { ...draft, isDuration };

  return { ...draft, isDuration, endsAt: draft.isAllDay ? draft.startsAt : addHours(draft.startsAt, 1) };
};

// Opens on the task's schedule, or on today (all day) for an unscheduled task.
export const toDraft = (
  { isDuration, isAllDay, startsAt, endsAt, recurrenceRule }: Schedule,
  now: number,
): ScheduleDraft => {
  if (!startsAt) {
    const today = startOfDay(now);

    return { isDuration: false, isAllDay: true, startsAt: today, endsAt: today, recurrence: null };
  }

  const start = parseISO(startsAt);
  const fallbackEnd = isAllDay ? start : addHours(start, 1);

  return {
    isDuration,
    isAllDay,
    startsAt: start,
    endsAt: endsAt ? parseISO(endsAt) : fallbackEnd,
    recurrence: recurrenceRule ? fromRRule(recurrenceRule, start) : null,
  };
};

// The draft's rule, or null when it doesn't repeat or its repeat isn't complete yet (no weekday picked).
const toRule = ({ recurrence }: ScheduleDraft) =>
  recurrence && !getRecurrenceError(recurrence) ? toRRule(recurrence) : null;

// A repeating draft starts on its series' first date ("every Wednesday" picked on a Monday starts on the Wednesday).
export const getDraftStart = (draft: ScheduleDraft) => {
  const rule = toRule(draft);
  const first = rule ? getFirstOccurrence(rule, draft.startsAt) : null;

  return first ?? draft.startsAt;
};

// The draft as saved. A repeat sends its anchor (where the series starts again) only when the rule or the start
// changed, so saving an unchanged repeat keeps the series as it was.
export const toPayload = (draft: ScheduleDraft, saved?: Schedule): Omit<UpdateTaskPayload, "id"> => {
  const { isDuration, isAllDay } = draft;
  const recurrenceRule = toRule(draft);
  const startsAt = getDraftStart(draft);
  const endsAt = addMilliseconds(draft.endsAt, startsAt.getTime() - draft.startsAt.getTime());
  const isSeriesMoved =
    recurrenceRule !== (saved?.recurrenceRule ?? null) || saved?.startsAt !== draft.startsAt.toISOString();

  return {
    isDuration,
    isAllDay,
    startsAt: startsAt.toISOString(),
    endsAt: isDuration ? endsAt.toISOString() : null,
    recurrenceRule,
    recurrenceTimeZone: recurrenceRule ? getTimeZone() : null,
    ...(recurrenceRule && isSeriesMoved && { recurrenceAnchorAt: draft.startsAt.toISOString() }),
  };
};

// Why the draft can't be saved, or null. Tasks start from now on, but a start left where it was saved may stay in the
// past, so an overdue task can still have its end changed. Mirrors Task#starts_at_is_not_in_the_past.
export const getDraftError = (draft: ScheduleDraft, savedStart: Date | null, now: number) => {
  const { isDuration, isAllDay, startsAt, endsAt, recurrence } = draft;
  const isStartMoved = savedStart?.getTime() !== startsAt.getTime();
  if (isStartMoved && isBefore(startsAt, getEarliestTaskStart(isAllDay, now))) return START_IN_PAST_ERROR;
  if (isDuration && isBefore(endsAt, startsAt)) return END_BEFORE_START_ERROR;
  if (!recurrence) return null;

  const recurrenceError = getRecurrenceError(recurrence);
  if (recurrenceError) return recurrenceError;

  return getFirstOccurrence(toRRule(recurrence), startsAt) ? null : NO_DATES_ERROR;
};

// The days a repeating draft falls on around `month` (with the weeks either side the calendar shows), for marking.
export const getOccurrenceDays = (draft: ScheduleDraft, month: Date) => {
  const rule = toRule(draft);
  if (!rule) return [];

  return getOccurrences(
    { rule, anchor: draft.startsAt },
    subDays(startOfMonth(month), 7),
    addDays(endOfMonth(month), 7),
  );
};

// The first time a timed task can start on `day` ("HH:mm"): from now on today, and any time on another day.
export const getMinStartTime = (day: Date, now: number) => {
  const earliest = getEarliestTaskStart(false, now);

  return isSameDay(day, earliest) ? toTimeInputValue(earliest) : undefined;
};

// Next week is its first day.
export const getQuickDays = (today: Date, weekStartsOn: WeekStartsOn) => [
  { label: "Today", day: today },
  { label: "Tomorrow", day: addDays(today, 1) },
  { label: "Next week", day: addWeeks(startOfWeek(today, { weekStartsOn }), 1) },
];
