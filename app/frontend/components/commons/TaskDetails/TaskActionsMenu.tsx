import { useRef, useState } from "react";

import { Ellipsis, ListTodo, SkipForward, Trash2 } from "lucide-react";

import type { Task } from "@/apis/types";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import useSkipOccurrence from "@/hooks/useSkipOccurrence";

import DeleteTaskDialog from "./DeleteTaskDialog";

type TaskActionsMenuProps = {
  task: Task;
  canDelete?: boolean;
  // The occurrence of a repeating task to skip; the one due now when not given.
  occurrenceStart?: string;
  onAddStep: () => void;
  onDeleted?: () => void;
};

// Adding steps to the task, skipping an occurrence of a repeating one and deleting it, behind one button so the header stays calm. Adding the first step is offered only while there are none; after that, Enter in a step adds the next.
// Deleting asks first. Renders nothing when there's nothing to offer.
const TaskActionsMenu = ({
  task,
  canDelete = true,
  occurrenceStart,
  onAddStep,
  onDeleted,
}: TaskActionsMenuProps) => {
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  // Set when "Add step" is picked, so the closing menu leaves focus in the new step row instead of on its trigger.
  const isAddingStep = useRef(false);
  const canAddStep = task.checklistItems.length === 0;
  const skippableStart = task.recurrenceRule ? (occurrenceStart ?? task.startsAt) : null;
  // Skipping in a popover closes it: the occurrence it showed is gone.
  const { skipOccurrence } = useSkipOccurrence(task, occurrenceStart ? onDeleted : undefined);

  const handleAddStep = () => {
    isAddingStep.current = true;
    onAddStep();
  };

  const handleCloseAutoFocus = (event: Event) => {
    if (!isAddingStep.current) return;

    event.preventDefault();
    isAddingStep.current = false;
  };

  const handleSkip = () => skippableStart && skipOccurrence(skippableStart);

  const handleDelete = () => setShowDeleteDialog(true);

  const handleDeleteDialogClose = () => setShowDeleteDialog(false);

  if (!canAddStep && !canDelete && !skippableStart) return null;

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
        <DropdownMenuContent align="end" className="min-w-40" onCloseAutoFocus={handleCloseAutoFocus}>
          {canAddStep && (
            <DropdownMenuItem onSelect={handleAddStep}>
              <ListTodo />
              Add step
            </DropdownMenuItem>
          )}
          {skippableStart && (
            <DropdownMenuItem onSelect={handleSkip}>
              <SkipForward />
              Skip this occurrence
            </DropdownMenuItem>
          )}
          {(canAddStep || skippableStart) && canDelete && <DropdownMenuSeparator />}
          {canDelete && (
            <DropdownMenuItem variant="destructive" onSelect={handleDelete}>
              <Trash2 />
              Delete task
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      {showDeleteDialog && (
        <DeleteTaskDialog task={task} onClose={handleDeleteDialogClose} onDeleted={onDeleted} />
      )}
    </>
  );
};

export default TaskActionsMenu;
