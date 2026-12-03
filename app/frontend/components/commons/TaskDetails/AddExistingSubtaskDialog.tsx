import type { Task } from "@/apis/types";
import TaskPicker from "@/components/commons/TaskPicker";
import { useTask } from "@/hooks/reactQuery/useTasksApi";
import useNestTask from "@/hooks/useNestTask";

type AddExistingSubtaskDialogProps = { task: Task; onClose: () => void };

// Moves a task that already exists under this one. The task itself and the tasks above it can't be picked, since that
// would make a loop. The task pane already has those; elsewhere (the Calendar) they load here. Its subtasks are already
// under it, so they're left out too.
const AddExistingSubtaskDialog = ({ task, onClose }: AddExistingSubtaskDialogProps) => {
  const { data: shownTask } = useTask(task.id, { enabled: !!task.parentId && !task.ancestors });
  const ancestorIds = (task.ancestors ?? shownTask?.ancestors ?? []).map(({ id }) => id);
  const { nestTask, isNesting, error } = useNestTask();

  const isExcluded = ({ id, parentId }: Task) =>
    id === task.id || parentId === task.id || ancestorIds.includes(id);

  const handlePick = (subtask: Task) =>
    nestTask({
      task: subtask,
      parentId: task.id,
      message: `Moved “${subtask.title}” under “${task.title}”`,
    }).then((nestError) => !nestError && onClose());

  return (
    <TaskPicker
      description="Pick a task to move under this one."
      error={error}
      isBusy={isNesting}
      isExcluded={isExcluded}
      title={`Add a subtask to “${task.title}”`}
      onClose={onClose}
      onPick={handlePick}
    />
  );
};

export default AddExistingSubtaskDialog;
