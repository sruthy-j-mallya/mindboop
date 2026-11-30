import { cn } from "cn";
import { ListTree } from "lucide-react";
import { Link } from "react-router";

import type { Task } from "@/apis/types";
import ScheduleLabel from "@/components/commons/ScheduleLabel";
import { Checkbox } from "@/components/ui/checkbox";
import { useUpdateTask } from "@/hooks/reactQuery/useTasksApi";
import { useUserPreference } from "@/hooks/reactQuery/useUserPreferencesApi";
import { getTaskPath } from "@/utils";
import { playCompletionSound } from "@/utils/completionSound";

type SubtaskRowProps = { subtask: Task };

// A subtask in its parent's pane. The checkbox completes or reopens it in place; the title opens it in its own pane,
// where its own subtasks are listed.
const SubtaskRow = ({ subtask }: SubtaskRowProps) => {
  const { id, title, isCompleted, lifeAreaId, openSubtasksCount } = subtask;
  const { data: preference } = useUserPreference();
  const { mutate: updateTask, isPending, error } = useUpdateTask();

  const handleToggle = () => {
    if (!isCompleted) playCompletionSound(preference?.completionSound);
    updateTask({ id, isCompleted: !isCompleted });
  };

  return (
    <li className="flex flex-col gap-1">
      <div className="flex items-center gap-3 rounded-md px-1 py-1 transition-colors hover:bg-muted">
        <Checkbox
          aria-label={`${isCompleted ? "Reopen" : "Complete"} ${title}`}
          checked={isCompleted}
          disabled={isPending}
          onCheckedChange={handleToggle}
        />
        <Link
          className={cn(
            "min-w-0 flex-1 truncate text-sm hover:underline",
            isCompleted && "text-muted-foreground line-through",
          )}
          to={getTaskPath(id, lifeAreaId)}
        >
          {title}
        </Link>
        {subtask.startsAt && !isCompleted && (
          <ScheduleLabel className="shrink-0 text-xs" schedule={subtask} />
        )}
        {openSubtasksCount > 0 && (
          <span className="flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
            <ListTree aria-hidden className="size-3.5" />
            {openSubtasksCount}
            <span className="sr-only"> subtasks to do</span>
          </span>
        )}
      </div>
      {error && (
        <p className="px-1 text-sm text-destructive" role="alert">
          {error.message}
        </p>
      )}
    </li>
  );
};

export default SubtaskRow;
