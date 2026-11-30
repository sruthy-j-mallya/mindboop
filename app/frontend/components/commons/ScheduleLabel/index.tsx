import { cn } from "cn";
import { Repeat } from "lucide-react";

import useCurrentTime from "@/hooks/useCurrentTime";
import useDatePreferences from "@/hooks/useDatePreferences";

import { SCHEDULE_REFRESH_INTERVAL, SCHEDULE_TONE_CLASS_NAMES } from "./constants";
import type { Schedule } from "./types";
import { describeScheduleRecurrence, formatSchedule, formatTodaySchedule, getScheduleTone } from "./utils";

type ScheduleLabelProps = {
  schedule: Schedule;
  // For a list of today's tasks, where the day would only repeat itself.
  isDayHidden?: boolean;
  className?: string;
};

// The task's date or duration in words, red once overdue and highlighted for today, with a repeat icon (named by how
// it repeats) for a repeating task. Renders nothing when unscheduled.
const ScheduleLabel = ({ schedule, isDayHidden = false, className }: ScheduleLabelProps) => {
  const now = useCurrentTime(!!schedule.startsAt, SCHEDULE_REFRESH_INTERVAL);
  const preferences = useDatePreferences();
  const label = (isDayHidden ? formatTodaySchedule : formatSchedule)(schedule, now, preferences);

  const recurrence = describeScheduleRecurrence(schedule);

  if (!label) return null;

  return (
    <span
      className={cn(
        recurrence && "inline-flex items-center gap-1",
        SCHEDULE_TONE_CLASS_NAMES[getScheduleTone(schedule, now)],
        className,
      )}
    >
      {label}
      {recurrence && <Repeat aria-label={recurrence} className="size-3 shrink-0" role="img" />}
    </span>
  );
};

export default ScheduleLabel;
