import {
  closestCenter,
  DndContext,
  type DragEndEvent,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { restrictToVerticalAxis } from "@dnd-kit/modifiers";
import { SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { cn } from "cn";
import type { ReactNode } from "react";
import { toast } from "sonner";

import type { ApiError } from "@/apis/axios";
import type { Task } from "@/apis/types";
import { Button } from "@/components/ui/button";
import { useInfiniteTasks, useUpdateTask } from "@/hooks/reactQuery/useTasksApi";
import useDroppedOrder from "@/hooks/useDroppedOrder";

import { SUBTASK_ANNOUNCEMENTS } from "./constants";
import Node from "./Node";
import { getMovePlace, sortSubtasks } from "./utils";

// `draft` is the new subtask row, which goes last in the list.
type LevelProps = { parent: Task; draft?: ReactNode; className?: string };

// One level of the tree: the parent's subtasks in the order they were put in, those still to do first. Those still to
// do can be dragged into another order by their handles; completed ones stay below them. A parent without any subtasks
// skips the request, and nothing shows until they've loaded, so the pane doesn't jump.
const Level = ({ parent, draft, className }: LevelProps) => {
  const hasSubtasks = parent.subtasksCount > 0;
  const { data, error, hasNextPage, fetchNextPage, isFetchingNextPage } = useInfiniteTasks(
    { parentId: parent.id },
    { enabled: hasSubtasks },
  );
  const listedSubtasks = hasSubtasks ? sortSubtasks(data?.pages.flatMap((page) => page.tasks) ?? []) : [];
  // A dropped subtask shows in its new place at once, rather than flashing back until the list reloads.
  const [subtasks, showMove, clearMove] = useDroppedOrder(listedSubtasks);
  const { mutate: updateTask } = useUpdateTask();
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const handleLoadMore = () => fetchNextPage();

  const handleMoveFailed = (moveError: ApiError) => {
    clearMove();
    toast.error(moveError.message);
  };

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;

    const id = String(active.id);
    const from = subtasks.findIndex((subtask) => subtask.id === id);
    const to = subtasks.findIndex((subtask) => subtask.id === over.id);
    const target = subtasks.at(to);
    // Completed subtasks stay below those still to do.
    if (from === -1 || !target || target.isCompleted) return;

    showMove(id, to);
    updateTask({ id, ...getMovePlace(target, from, to) }, { onError: handleMoveFailed });
  };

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
      {/* Each level sorts on its own, so a subtask stays under its parent while dragged. */}
      <DndContext
        accessibility={{ announcements: SUBTASK_ANNOUNCEMENTS }}
        collisionDetection={closestCenter}
        modifiers={[restrictToVerticalAxis]}
        sensors={sensors}
        onDragEnd={handleDragEnd}
      >
        <SortableContext items={subtasks} strategy={verticalListSortingStrategy}>
          <ul aria-label={`Subtasks of ${parent.title}`} className="flex flex-col">
            {subtasks.map((subtask) => (
              <Node key={subtask.id} subtask={subtask} />
            ))}
            {draft}
          </ul>
        </SortableContext>
      </DndContext>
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
