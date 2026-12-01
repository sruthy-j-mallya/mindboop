import { cn } from "cn";
import type { ReactNode } from "react";

import type { Task } from "@/apis/types";
import { Button } from "@/components/ui/button";
import { useInfiniteTasks } from "@/hooks/reactQuery/useTasksApi";

import Node from "./Node";
import { sortSubtasks } from "./utils";

// `draft` is the new subtask row, which goes last in the list.
type LevelProps = { parent: Task; draft?: ReactNode; className?: string };

// One level of the tree: the parent's subtasks, those still to do first. A parent without any skips the request, and
// nothing shows until they've loaded, so the pane doesn't jump.
const Level = ({ parent, draft, className }: LevelProps) => {
  const hasSubtasks = parent.subtasksCount > 0;
  const { data, error, hasNextPage, fetchNextPage, isFetchingNextPage } = useInfiniteTasks(
    { parentId: parent.id },
    { enabled: hasSubtasks },
  );
  const subtasks = hasSubtasks ? sortSubtasks(data?.pages.flatMap((page) => page.tasks) ?? []) : [];

  const handleLoadMore = () => fetchNextPage();

  if (error) {
    return (
      <p className={cn("text-sm text-destructive", className)} role="alert">
        {error.message}
      </p>
    );
  }

  if (subtasks.length === 0 && !draft) return null;

  return (
    <div className={cn("flex flex-col", className)}>
      <ul aria-label={`Subtasks of ${parent.title}`} className="flex flex-col">
        {subtasks.map((subtask) => (
          <Node key={subtask.id} subtask={subtask} />
        ))}
        {draft}
      </ul>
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
    </div>
  );
};

export default Level;
