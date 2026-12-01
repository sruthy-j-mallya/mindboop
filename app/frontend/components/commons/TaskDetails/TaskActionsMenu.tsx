import { useRef, useState } from "react";

import {
  CornerDownRight,
  CornerLeftUp,
  Ellipsis,
  ListTodo,
  ListTree,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";

import type { Task } from "@/apis/types";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useTask } from "@/hooks/reactQuery/useTasksApi";
import useNestTask from "@/hooks/useNestTask";

import AddExistingSubtaskDialog from "./AddExistingSubtaskDialog";
import DeleteTaskDialog from "./DeleteTaskDialog";
import MoveUnderDialog from "./MoveUnderDialog";
import type { TaskActionsDialog } from "./types";

type TaskActionsMenuProps = {
  task: Task;
  canDelete?: boolean;
  // Off on the Timer, which is about the task on the clock rather than where it sits in the tree.
  canNest?: boolean;
  onAddStep: () => void;
  onAddSubtask: () => void;
  onDeleted?: () => void;
};

// Everything that isn't needed every time, behind one button so the header stays calm: adding steps and subtasks, moving
// the task in the tree, and deleting it. Adding the first step is offered only while there are none; after that, Enter
// in a step adds the next. Deleting asks first. Renders nothing when there's nothing to offer.
const TaskActionsMenu = ({
  task,
  canDelete = true,
  canNest = true,
  onAddStep,
  onAddSubtask,
  onDeleted,
}: TaskActionsMenuProps) => {
  const [dialog, setDialog] = useState<TaskActionsDialog | null>(null);
  // A new row picked from the menu opens only once the menu has gone. While it fades out, the item under the pointer
  // can still take focus, which would blur the new row and close (or save) it. The closing menu then leaves focus in the
  // row instead of on its trigger.
  const openRowOnClose = useRef<(() => void) | null>(null);
  // The parent's title, for "Move out of". The task pane already has it; elsewhere (the Calendar) it loads here, as for
  // the trail above the title.
  const { data: shownTask } = useTask(task.id, { enabled: canNest && !!task.parentId && !task.ancestors });
  const parentTitle = (task.ancestors ?? shownTask?.ancestors)?.at(-1)?.title;
  const { nestTask } = useNestTask();
  const canAddStep = task.checklistItems.length === 0;

  const handleAddStep = () => (openRowOnClose.current = onAddStep);

  const handleAddSubtask = () => (openRowOnClose.current = onAddSubtask);

  const handleCloseAutoFocus = (event: Event) => {
    const openRow = openRowOnClose.current;
    if (!openRow) return;

    event.preventDefault();
    openRowOnClose.current = null;
    openRow();
  };

  const handleAddExisting = () => setDialog("addExisting");

  const handleMoveUnder = () => setDialog("moveUnder");

  // A failure shows in a toast, since the menu has closed by then.
  const handleMoveOut = () =>
    nestTask({
      task,
      parentId: null,
      message: parentTitle
        ? `Moved “${task.title}” out of “${parentTitle}”`
        : `Moved “${task.title}” to the top`,
    }).then((nestError) => nestError && toast.error(nestError.message));

  const handleDelete = () => setDialog("delete");

  const handleDialogClose = () => setDialog(null);

  if (!canAddStep && !canNest && !canDelete) return null;

  return (
    <>
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button
            aria-label="More actions"
            className="shrink-0 text-muted-foreground"
            size="icon-sm"
            type="button"
            variant="ghost"
          >
            <Ellipsis />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-48" onCloseAutoFocus={handleCloseAutoFocus}>
          {canAddStep && (
            <DropdownMenuItem onSelect={handleAddStep}>
              <ListTodo />
              Add step
            </DropdownMenuItem>
          )}
          {canNest && (
            <>
              <DropdownMenuSub>
                <DropdownMenuSubTrigger className="gap-2">
                  <ListTree className="size-4 text-muted-foreground" />
                  Add subtask
                </DropdownMenuSubTrigger>
                <DropdownMenuSubContent>
                  <DropdownMenuItem onSelect={handleAddSubtask}>
                    <Plus />
                    New subtask
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={handleAddExisting}>
                    <Search />
                    Existing task…
                  </DropdownMenuItem>
                </DropdownMenuSubContent>
              </DropdownMenuSub>
              <DropdownMenuItem onSelect={handleMoveUnder}>
                <CornerDownRight />
                Move under a task…
              </DropdownMenuItem>
              {task.parentId && (
                <DropdownMenuItem onSelect={handleMoveOut}>
                  <CornerLeftUp />
                  <span className="min-w-0 truncate">
                    {parentTitle ? `Move out of “${parentTitle}”` : "Move to the top"}
                  </span>
                </DropdownMenuItem>
              )}
            </>
          )}
          {(canAddStep || canNest) && canDelete && <DropdownMenuSeparator />}
          {canDelete && (
            <DropdownMenuItem variant="destructive" onSelect={handleDelete}>
              <Trash2 />
              Delete task
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      {dialog === "addExisting" && <AddExistingSubtaskDialog task={task} onClose={handleDialogClose} />}
      {dialog === "moveUnder" && <MoveUnderDialog task={task} onClose={handleDialogClose} />}
      {dialog === "delete" && (
        <DeleteTaskDialog task={task} onClose={handleDialogClose} onDeleted={onDeleted} />
      )}
    </>
  );
};

export default TaskActionsMenu;
