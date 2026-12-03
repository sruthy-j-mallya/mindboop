import { ChevronRight } from "lucide-react";
import { Link } from "react-router";

import type { Task } from "@/apis/types";
import { useTask } from "@/hooks/reactQuery/useTasksApi";
import { getTaskPath } from "@/utils";

type TaskTrailProps = { task: Task };

// Above a subtask's title: the tasks it's under, from the top of its tree down to its parent, each opening its own pane.
// The title below ends the trail. The task pane already has the ancestors; elsewhere (the Calendar, the Timer) they load here.
const TaskTrail = ({ task }: TaskTrailProps) => {
  const { data: shownTask } = useTask(task.id, { enabled: !!task.parentId && !task.ancestors });
  const ancestors = task.ancestors ?? shownTask?.ancestors ?? [];

  if (!task.parentId || ancestors.length === 0) return null;

  return (
    <nav aria-label="Parent tasks">
      <ol className="flex flex-wrap items-center gap-1 text-sm text-muted-foreground">
        {ancestors.map(({ id, title, lifeAreaId }) => (
          <li key={id} className="flex min-w-0 items-center gap-1">
            <Link
              className="max-w-48 truncate rounded-sm transition-colors hover:text-foreground hover:underline"
              to={getTaskPath(id, lifeAreaId)}
            >
              {title}
            </Link>
            <ChevronRight aria-hidden className="size-3.5 shrink-0" />
          </li>
        ))}
      </ol>
    </nav>
  );
};

export default TaskTrail;
