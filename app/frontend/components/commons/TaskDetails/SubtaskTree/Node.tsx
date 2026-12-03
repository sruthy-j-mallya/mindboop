import { useState } from "react";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { cn } from "cn";
import { ChevronRight, GripVertical, ListTree } from "lucide-react";
import { Link } from "react-router";

import type { Task } from "@/apis/types";
import ScheduleLabel from "@/components/commons/ScheduleLabel";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { useUpdateTask } from "@/hooks/reactQuery/useTasksApi";
import { useUserPreference } from "@/hooks/reactQuery/useUserPreferencesApi";
import { getTaskPath } from "@/utils";
import { playCompletionSound } from "@/utils/completionSound";

// Level renders Node, and an open Node renders the Level below it, so the tree goes as deep as the tasks do.
import Level from "./Level";

type NodeProps = { subtask: Task };

// A subtask in the tree, laid out like a row in the task lists. The checkbox completes or reopens it in place; the title
// opens it in its own pane. Its own subtasks start collapsed, and the chevron opens them one level at a time. One still
// to do moves up and down among the others by its handle, taking its own subtasks with it.
const Node = ({ subtask }: NodeProps) => {
  const { id, title, isCompleted, lifeAreaId, subtasksCount, openSubtasksCount } = subtask;
  const [isExpanded, setIsExpanded] = useState(false);
  const { data: preference } = useUserPreference();
  const { mutate: updateTask, isPending, error } = useUpdateTask();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id,
    data: { title },
    disabled: isCompleted,
  });

  const handleToggleComplete = () => {
    if (!isCompleted) playCompletionSound(preference?.completionSound);
    updateTask({ id, isCompleted: !isCompleted });
  };

  const handleToggleExpanded = () => setIsExpanded((expanded) => !expanded);

  return (
    <li
      ref={setNodeRef}
      className={cn("flex flex-col rounded-md", isDragging && "relative z-10 bg-card shadow-md")}
      style={{ transform: CSS.Translate.toString(transform), transition }}
    >
      <div className="group flex items-center gap-2 rounded-md py-1 pr-2 transition-colors hover:bg-muted">
        {/* As on a step: it shows while the row is hovered or has focus, keeping its space so the row doesn't shift, and
            always on touch screens. Completed subtasks keep the space without one. */}
        {isCompleted ? (
          <span aria-hidden className="-mr-2 w-4 shrink-0" />
        ) : (
          <Button
            aria-label={`Reorder ${title}`}
            className={cn(
              "-mr-2 w-4 shrink-0 cursor-grab touch-none text-muted-foreground opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100 active:cursor-grabbing pointer-coarse:opacity-100",
              isDragging && "opacity-100",
            )}
            size="icon-xs"
            type="button"
            variant="ghost"
            {...attributes}
            {...listeners}
          >
            <GripVertical />
          </Button>
        )}
        {/* Rows without subtasks keep the space, so titles line up down the tree. */}
        {subtasksCount > 0 ? (
          <Button
            aria-expanded={isExpanded}
            aria-label={`${isExpanded ? "Hide" : "Show"} subtasks of ${title}`}
            className="-ml-1 shrink-0 text-muted-foreground"
            size="icon-xs"
            type="button"
            variant="ghost"
            onClick={handleToggleExpanded}
          >
            <ChevronRight className={cn("transition-transform", isExpanded && "rotate-90")} />
          </Button>
        ) : (
          <span aria-hidden className="-ml-1 size-6 shrink-0" />
        )}
        <Checkbox
          aria-label={`${isCompleted ? "Reopen" : "Complete"} ${title}`}
          checked={isCompleted}
          disabled={isPending}
          onCheckedChange={handleToggleComplete}
        />
        <Link
          to={getTaskPath(id, lifeAreaId)}
          className={cn(
            "min-w-0 flex-1 truncate text-sm hover:underline",
            isCompleted && "text-muted-foreground line-through",
          )}
        >
          {title}
        </Link>
        {subtask.startsAt && !isCompleted && (
          <ScheduleLabel className="shrink-0 text-xs" schedule={subtask} />
        )}
        {openSubtasksCount > 0 && (
          <span className="flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
            <ListTree aria-hidden className="size-3.5" />
            {openSubtasksCount}
            <span className="sr-only"> subtasks to do</span>
          </span>
        )}
      </div>
      {error && (
        <p className="pl-8 text-sm text-destructive" role="alert">
          {error.message}
        </p>
      )}
      {/* Indented under the chevron, with a rail down the side, as in the task lists. */}
      {isExpanded && <Level className="ml-6 border-l border-border pl-1" parent={subtask} />}
    </li>
  );
};

export default Node;
