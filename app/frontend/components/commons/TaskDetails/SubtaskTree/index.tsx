import type { Task } from "@/apis/types";

import DraftRow from "./DraftRow";
import Level from "./Level";

type SubtaskTreeProps = { task: Task; isAddingSubtask: boolean; onAddingSubtaskEnd: () => void };

// The task's subtasks as a tree, under its steps. Subtasks are an extra, so there's no heading and no field: a task
// without any shows nothing until "Add subtask" in its menu opens a new row here. Its own subtasks are listed; theirs
// stay collapsed until opened.
const SubtaskTree = ({ task, isAddingSubtask, onAddingSubtaskEnd }: SubtaskTreeProps) => {
  if (task.subtasksCount === 0 && !isAddingSubtask) return null;

  return (
    <section aria-label="Subtasks">
      {/* Pulled left so the checkboxes line up with the steps' above. */}
      <Level
        className="-ml-3"
        draft={isAddingSubtask && <DraftRow parentId={task.id} onClose={onAddingSubtaskEnd} />}
        parent={task}
      />
    </section>
  );
};

export default SubtaskTree;
