import { useNavigate } from "react-router";
import { toast } from "sonner";

import type { ApiError } from "@/apis/axios";
import type { Task, TaskPlace } from "@/apis/types";
import UndoLabel from "@/components/commons/UndoLabel";
import { UNDO_TOAST_DURATION } from "@/constants";
import { useUpdateTask } from "@/hooks/reactQuery/useTasksApi";
import useOpenTask from "@/hooks/useOpenTask";
import { getTaskPath } from "@/utils";

type NestTaskArgs = {
  task: Pick<Task, "id" | "parentId" | "lifeAreaId">;
  // The new parent, or null to move the task to the top.
  parentId: string | null;
  // Where it goes among the parent's subtasks; without one, it goes last (or stays where it is under the same parent).
  place?: TaskPlace;
  // Where it was, so undoing puts it back there.
  previousPlace?: TaskPlace;
  // What the toast says once it's done.
  message: string;
};

// Moves a task under another (or back to the top), or to another place under the same one, then offers to undo it in a
// toast. A task moved under a parent in
// another area moves into that area, so undoing puts the area back too, and a task open beside a list follows it to its
// new one. The promises (mutateAsync) settle even once the menu or dialog has unmounted.
const useNestTask = () => {
  const navigate = useNavigate();
  const { openTaskId } = useOpenTask();
  const { mutateAsync: updateTask, isPending, error } = useUpdateTask();

  const followTask = ({ id, lifeAreaId }: Pick<Task, "id" | "lifeAreaId">) => {
    if (openTaskId === id) navigate(getTaskPath(id, lifeAreaId));
  };

  const handleUndoFailed = (undoError: ApiError) => toast.error(undoError.message);

  const nestTask = ({ task, parentId, place, previousPlace, message }: NestTaskArgs) => {
    const { id, parentId: previousParentId, lifeAreaId: previousLifeAreaId } = task;

    const handleUndo = () =>
      updateTask({ id, parentId: previousParentId, lifeAreaId: previousLifeAreaId, ...previousPlace })
        .then(({ task: restored }) => followTask(restored))
        .catch(handleUndoFailed);

    const handleNested = ({ task: nested }: { task: Task }) => {
      if (nested.lifeAreaId !== previousLifeAreaId) followTask(nested);
      toast(message, {
        action: { label: <UndoLabel />, onClick: handleUndo },
        duration: UNDO_TOAST_DURATION,
      });
    };

    // Resolves to the error if it failed, and null once it's done. The error also shows through `error`.
    return updateTask({ id, parentId, ...place }).then(
      (data) => {
        handleNested(data);
        return null;
      },
      (nestError: ApiError) => nestError,
    );
  };

  return { nestTask, isNesting: isPending, error };
};

export default useNestTask;
