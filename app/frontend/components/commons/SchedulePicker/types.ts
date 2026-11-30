import type { Task, UpdateTaskPayload } from "@/apis/types";
import type { RecurrenceConfig } from "@/utils/recurrence/types";

// The picker's working copy of a task's schedule. `endsAt` is kept on the Date tab too, so switching to Duration and
// back doesn't lose it. All-day dates sit at the start of their day. `recurrence` is null when it doesn't repeat.
export type ScheduleDraft = {
  isDuration: boolean;
  isAllDay: boolean;
  startsAt: Date;
  endsAt: Date;
  recurrence: RecurrenceConfig | null;
};

// What the picker saves: the task's schedule fields, without its id.
export type SchedulePayload = Pick<
  UpdateTaskPayload,
  | "isDuration"
  | "isAllDay"
  | "startsAt"
  | "endsAt"
  | "recurrenceRule"
  | "recurrenceTimeZone"
  | "recurrenceAnchorAt"
>;

// A schedule as stored on a task. A new task's (on the Calendar) may leave out how it repeats.
export type Schedule = Pick<Task, "isDuration" | "isAllDay" | "startsAt" | "endsAt"> &
  Partial<Pick<Task, "recurrenceRule" | "recurrenceAnchorAt" | "skippedOccurrences">>;
