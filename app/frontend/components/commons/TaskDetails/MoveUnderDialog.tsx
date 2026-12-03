import type { Task } from "@/apis/types";
import TaskPicker from "@/components/commons/TaskPicker";
import useNestTask from "@/hooks/useNestTask";

type MoveUnderDialogProps = { task: Task; onClose: () => void };

// Makes the task a subtask of another one it picks. The task itself and everything below it can't be picked, since that
// would make a loop, and nor can its current parent, which would change nothing.
const MoveUnderDialog = ({ task, onClose }: MoveUnderDialogProps) => {
  const { nestTask, isNesting, error } = useNestTask();

  const isCurrentParent = ({ id }: Task) => id === task.parentId;

  const handlePick = (parent: Task) =>
    nestTask({ task, parentId: parent.id, message: `Moved “${task.title}” under “${parent.title}”` }).then(
      (nestError) => !nestError && onClose(),
    );

  return (
    <TaskPicker
      description="Pick the task it becomes a subtask of."
      error={error}
      excludeSubtreeOf={task.id}
      isBusy={isNesting}
      isExcluded={isCurrentParent}
      title={`Move “${task.title}” under…`}
      onClose={onClose}
      onPick={handlePick}
    />
  );
};

export default MoveUnderDialog;
