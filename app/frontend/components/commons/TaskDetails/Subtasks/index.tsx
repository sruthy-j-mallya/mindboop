import { useId } from "react";

import type { Task } from "@/apis/types";
import { Button } from "@/components/ui/button";
import { useInfiniteTasks } from "@/hooks/reactQuery/useTasksApi";

import AddSubtaskForm from "./AddSubtaskForm";
import SubtaskRow from "./SubtaskRow";
import { sortSubtasks } from "./utils";

type SubtasksProps = { task: Task };

// The task's subtasks, one level down (those still to do first), and a field to add more. A task without any skips the
// request.
const Subtasks = ({ task }: SubtasksProps) => {
  const headingId = useId();
  const { data, error, hasNextPage, fetchNextPage, isFetchingNextPage } = useInfiniteTasks(
    { parentId: task.id },
    { enabled: task.subtasksCount > 0 },
  );
  const subtasks =
    task.subtasksCount > 0 ? sortSubtasks(data?.pages.flatMap((page) => page.tasks) ?? []) : [];
  const doneCount = subtasks.filter(({ isCompleted }) => isCompleted).length;

  const handleLoadMore = () => fetchNextPage();

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-2">
      <h3
        className="flex items-center gap-2 text-xs font-medium tracking-wider text-muted-foreground uppercase"
        id={headingId}
      >
        Subtasks
        {subtasks.length > 0 && (
          <span className="font-normal tracking-normal normal-case">
            {doneCount} of {subtasks.length} done
          </span>
        )}
      </h3>
      {error && (
        <p className="text-sm text-destructive" role="alert">
          {error.message}
        </p>
      )}
      {subtasks.length > 0 && (
        <ul aria-labelledby={headingId} className="flex flex-col">
          {subtasks.map((subtask) => (
            <SubtaskRow key={subtask.id} subtask={subtask} />
          ))}
        </ul>
      )}
      {hasNextPage && (
        <Button
          className="self-start"
          disabled={isFetchingNextPage}
          size="sm"
          type="button"
          variant="ghost"
          onClick={handleLoadMore}
        >
          Load more subtasks
        </Button>
      )}
      <AddSubtaskForm parent={task} />
    </section>
  );
};

export default Subtasks;
