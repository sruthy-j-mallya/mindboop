import type { LifeArea, Task } from "@/apis/types";
import { Button } from "@/components/ui/button";
import { useInfiniteTasks } from "@/hooks/reactQuery/useTasksApi";

import { getTaskFilters } from "../utils";
import TaskRow from "./TaskRow";

// `ancestorIds` are the tasks the parent is listed under, from the top of the list down.
type SubtaskListProps = { parent: Task; ancestorIds: string[]; lifeArea?: LifeArea };

// A task's subtasks still to do in the same list, in the order they were put in, indented under it with a rail down the side. Each can have its own,
// so the tree goes as deep as the tasks do. Nothing shows until they've loaded, so the list doesn't jump.
const SubtaskList = ({ parent, ancestorIds, lifeArea }: SubtaskListProps) => {
  const { data, error, hasNextPage, fetchNextPage, isFetchingNextPage } = useInfiniteTasks({
    ...getTaskFilters(lifeArea),
    parentId: parent.id,
  });
  const subtasks = data?.pages.flatMap((page) => page.tasks) ?? [];

  const handleLoadMore = () => fetchNextPage();

  if (error) {
    return (
      <p className="ml-7 px-3 text-sm text-destructive" role="alert">
        {error.message}
      </p>
    );
  }

  if (subtasks.length === 0) return null;

  return (
    <div className="ml-7 flex flex-col gap-1 border-l border-border pl-1">
      <ul aria-label={`Subtasks of ${parent.title}`} className="flex flex-col gap-1">
        {subtasks.map((subtask, index) => (
          <TaskRow
            key={subtask.id}
            ancestorIds={[...ancestorIds, parent.id]}
            lifeArea={lifeArea}
            listParent={parent}
            neighbours={{ previousId: subtasks[index - 1]?.id, nextId: subtasks[index + 1]?.id }}
            task={subtask}
          />
        ))}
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

export default SubtaskList;
