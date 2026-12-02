import { toast } from "sonner";

import useNestTask from "@/hooks/useNestTask";

import type { DropZone, TaskDragData, TaskDropData } from "./types";
import { describeMove, getDropMove, getPreviousPlace } from "./utils";

// Moves a task dropped on a row in the list: into the row, as its last subtask, or beside it, at the row's level (just
// above or below it, under a parent). A toast offers to undo it; a drop that changes nothing does nothing.
const useNestDroppedTask = () => {
  const { nestTask } = useNestTask();

  const nestDroppedTask = (dragged: TaskDragData, drop: TaskDropData, zone: DropZone) => {
    const move = getDropMove(dragged, drop, zone);
    if (!move) return;

    const { task, listParentId } = dragged;
    const message = `Moved “${task.title}” ${describeMove(move, drop.task.title, listParentId)}`;

    // The drag has ended by the time it fails, so the error shows in a toast.
    void nestTask({
      task,
      parentId: move.parent?.id ?? null,
      place: move.place,
      previousPlace: getPreviousPlace(dragged),
      message,
    }).then((error) => error && toast.error(error.message));
  };

  return nestDroppedTask;
};

export default useNestDroppedTask;
