import { CalendarDays } from "lucide-react";

import ScheduleLabel from "@/components/commons/ScheduleLabel";
import SchedulePicker from "@/components/commons/SchedulePicker";
import type { Schedule, SchedulePayload } from "@/components/commons/SchedulePicker/types";
import { Button } from "@/components/ui/button";

type NewTaskScheduleButtonProps = {
  schedule: Schedule;
  onSave: (schedule: SchedulePayload) => void;
  onCloseAutoFocus: (event: Event) => void;
};

// The new task's date: a calendar icon until one is picked, then the date itself as a chip, like a task row's.
const NewTaskScheduleButton = ({ schedule, onSave, onCloseAutoFocus }: NewTaskScheduleButtonProps) => (
  <SchedulePicker
    align="end"
    clearLabel="Remove date"
    schedule={schedule}
    onCloseAutoFocus={onCloseAutoFocus}
    onSave={onSave}
  >
    {schedule.startsAt ? (
      <Button
        className="h-6 max-w-[55%] min-w-0 shrink-0 gap-1 rounded-full border-border bg-background px-2 text-xs font-normal shadow-none hover:border-muted-foreground/40 hover:bg-background has-[>svg]:px-2 dark:bg-background dark:hover:bg-background"
        size="sm"
        type="button"
        variant="outline"
      >
        <CalendarDays className="size-3.5 text-muted-foreground" />
        <span className="sr-only">Date of the new task:</span>{" "}
        <ScheduleLabel className="min-w-0 truncate" schedule={schedule} />
      </Button>
    ) : (
      <Button
        aria-label="Set a date for the new task"
        className="shrink-0 text-muted-foreground"
        size="icon-sm"
        type="button"
        variant="ghost"
      >
        <CalendarDays />
      </Button>
    )}
  </SchedulePicker>
);

export default NewTaskScheduleButton;
