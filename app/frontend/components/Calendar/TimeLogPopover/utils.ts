import { isSameDay } from "date-fns";

import type { LogTimePayload, Routine, TimeFormat } from "@/apis/types";
import { formatTime, formatTimeRange, formatWeekdayDate } from "@/utils/dateTime";

import type { TimeRange } from "../types";
import type { TimeLogFormValues } from "./constants";

// "Thu, 12 Nov, 3:15 – 4pm", or with both days when it crosses midnight.
export const formatLoggedRange = ({ start, end }: TimeRange, timeFormat: TimeFormat) => {
  if (isSameDay(start, end)) {
    return `${formatWeekdayDate(start)}, ${formatTimeRange(start, end, timeFormat)}`;
  }

  const [startLabel, endLabel] = [start, end].map(
    (date) => `${formatWeekdayDate(date)}, ${formatTime(date, timeFormat)}`,
  );

  return `${startLabel} – ${endLabel}`;
};

// "Thu, 26 Nov", or "Thu, 26 Nov – Fri, 27 Nov" when the range crosses midnight.
export const formatLoggedDays = ({ start, end }: TimeRange) =>
  isSameDay(start, end)
    ? formatWeekdayDate(start)
    : `${formatWeekdayDate(start)} – ${formatWeekdayDate(end)}`;

// A linked task or routine wins over a typed title. Returns null when there's none, so nothing is saved.
export const buildLogTimePayload = ({ title, link, start, end }: TimeLogFormValues) => {
  const times = { mode: "manual", startedAt: start.toISOString(), completedAt: end.toISOString() } as const;
  if (link?.kind === "task") return { ...times, taskId: link.id } satisfies LogTimePayload;
  if (link?.kind === "routine") return { ...times, routineId: link.id } satisfies LogTimePayload;

  return title ? ({ ...times, title } satisfies LogTimePayload) : null;
};

// Active routines whose title contains the search term, ignoring case. An archived one takes no new sessions.
export const matchRoutines = (routines: Routine[], searchTerm: string) => {
  const needle = searchTerm.trim().toLowerCase();
  if (!needle) return [];

  return routines.filter(({ archivedAt, title }) => !archivedAt && title.toLowerCase().includes(needle));
};
