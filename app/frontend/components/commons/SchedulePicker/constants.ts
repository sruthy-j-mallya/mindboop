import { format } from "date-fns";

import type { UpdateTaskPayload } from "@/apis/types";
import { MINUTES_PER_HOUR } from "@/constants";

import type { Schedule } from "./types";

export const DATE_TAB = "date";

export const DURATION_TAB = "duration";

// A new timed slot starts at the next full hour today, or at 9am on any other day, and lasts an hour.
export const DEFAULT_START_HOUR = 9;

export const TIME_INPUT_FORMAT = "HH:mm";

export const TIME_SLOT_MINUTES = 30;

// The time picker's options: every half hour of the day, as "HH:mm".
export const TIME_SLOTS = Array.from({ length: (24 * MINUTES_PER_HOUR) / TIME_SLOT_MINUTES }, (_, index) =>
  format(new Date(2000, 0, 1, 0, index * TIME_SLOT_MINUTES), TIME_INPUT_FORMAT),
);

// The slot the picker's list opens on when there's no time yet.
export const DEFAULT_TIME_SLOT_INDEX = (DEFAULT_START_HOUR * MINUTES_PER_HOUR) / TIME_SLOT_MINUTES;

// Typed times: "3", "3pm", "3:30 p.m.", "15:30", "1530", "9.30am". parseTimeText rejects an "m" without "a" or "p".
// Anchored with only single optional tokens (no nested quantifiers), so it can't backtrack; safe-regex is a heuristic.
// eslint-disable-next-line security/detect-unsafe-regex
export const TIME_TEXT_PATTERN = /^(\d{1,2})[:.]?(\d{2})?\s*([ap])?\.?(m)?\.?$/i;

export const CLEARED_SCHEDULE: Omit<UpdateTaskPayload, "id"> = {
  isDuration: false,
  isAllDay: false,
  startsAt: null,
  endsAt: null,
  recurrenceRule: null,
  recurrenceTimeZone: null,
  recurrenceAnchorAt: null,
};

export const NO_DATES_ERROR = "This repeat has no dates from the start";

// The days a repeat falls on, in the Date tab's calendar: a soft fill, under the picked start's solid one.
export const OCCURRENCE_CLASS_NAME = "[&>button]:bg-primary/30 [&>button]:text-foreground";

// A row under the tabs (Time, Repeat, how it ends): the whole row opens its options.
export const ROW_CLASS_NAME =
  "flex h-9 w-full items-center gap-2 rounded-md bg-muted/60 px-3 text-left text-sm transition-colors outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50 data-[state=open]:bg-muted [&_svg]:size-4 [&_svg]:shrink-0";

export const END_BEFORE_START_ERROR = "The end can't be before the start";

export const START_IN_PAST_ERROR = "Tasks can only be scheduled from now on";

export const UNSCHEDULED: Schedule = { isDuration: false, isAllDay: false, startsAt: null, endsAt: null };

// A compact calendar, shared by the Date tab and the Duration tab's date fields, so the picker fits above or below its
// button on short screens: smaller day cells and tight rows (shadcn's default leaves 0.5rem between weeks).
export const CALENDAR_CLASS_NAME = "p-0 [--cell-size:--spacing(8)]";

export const CALENDAR_CLASS_NAMES = { week: "mt-0.5 flex w-full" };
