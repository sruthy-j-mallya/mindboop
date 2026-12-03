import { type ChangeEvent, type KeyboardEvent, useEffect, useId, useRef, useState } from "react";

import { keepPreviousData } from "@tanstack/react-query";
import { Search } from "lucide-react";

import type { ApiError } from "@/apis/axios";
import type { Task } from "@/apis/types";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { SEARCH_DEBOUNCE_DELAY } from "@/constants";
import { useLifeAreas } from "@/hooks/reactQuery/useLifeAreasApi";
import { useTasks } from "@/hooks/reactQuery/useTasksApi";
import useDebouncedValue from "@/hooks/useDebouncedValue";

import Option from "./Option";

type TaskPickerProps = {
  title: string;
  description: string;
  // Leaves tasks out of the list, such as the task itself.
  isExcluded?: (task: Task) => boolean;
  // Leaves out that task and everything below it, on the server.
  excludeSubtreeOf?: string;
  isBusy?: boolean;
  error?: ApiError | null;
  onPick: (task: Task) => void;
  onClose: () => void;
};

// A dialog to pick an open task from any area or the Inbox, searched by title on the server (a page of matches,
// soonest due first). An ARIA combobox: typing narrows the list, arrows move the highlight, Enter picks.
const TaskPicker = ({
  title,
  description,
  isExcluded,
  excludeSubtreeOf,
  isBusy = false,
  error,
  onPick,
  onClose,
}: TaskPickerProps) => {
  const listboxId = useId();
  const listboxRef = useRef<HTMLUListElement>(null);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const searchTerm = useDebouncedValue(query.trim(), SEARCH_DEBOUNCE_DELAY);
  // The previous matches stay listed while the next search loads, so the list doesn't flash empty between keys.
  const {
    data,
    isPending,
    isPlaceholderData,
    error: listError,
  } = useTasks(
    { isCompleted: false, searchTerm: searchTerm || undefined, excludeSubtreeOf },
    { placeholderData: keepPreviousData },
  );
  const { data: lifeAreas = [] } = useLifeAreas();
  const tasks = (data?.tasks ?? []).filter((task) => !isExcluded?.(task));
  // Enter waits for the matches of what's typed, so it can't pick from the previous search's list.
  const isSettled = !isPlaceholderData && searchTerm === query.trim();
  const hasMore = (data?.totalPages ?? 0) > 1;
  const activeTask = tasks.length > 0 ? tasks[Math.min(activeIndex, tasks.length - 1)] : undefined;
  const optionId = (task: Task) => `${listboxId}-${task.id}`;

  useEffect(() => {
    listboxRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "nearest" });
  }, [activeTask]);

  const pick = (task: Task) => {
    if (!isBusy) onPick(task);
  };

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    setQuery(event.target.value);
    setActiveIndex(0);
  };

  const moveHighlight = (step: number) =>
    setActiveIndex(Math.min(Math.max(activeIndex + step, 0), Math.max(tasks.length - 1, 0)));

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    const { key } = event;
    if (key === "Enter" && activeTask && isSettled) {
      event.preventDefault();
      pick(activeTask);
    } else if (key === "ArrowDown" || key === "ArrowUp") {
      event.preventDefault();
      moveHighlight(key === "ArrowDown" ? 1 : -1);
    }
  };

  const getStatus = () => {
    if (isPending) return "Loading tasks…";
    if (tasks.length > 0) return null;

    return searchTerm ? `No open tasks match “${searchTerm}”` : "No other open tasks";
  };

  const status = getStatus();
  const shownError = error ?? listError;

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="gap-4 rounded-2xl p-6 sm:max-w-lg">
        <DialogHeader className="text-left">
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <div className="relative">
          <Search
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            autoFocus
            aria-activedescendant={activeTask ? optionId(activeTask) : undefined}
            aria-autocomplete="list"
            aria-controls={listboxId}
            aria-expanded
            aria-label="Search tasks"
            autoComplete="off"
            className="pl-9"
            placeholder="Search tasks"
            role="combobox"
            value={query}
            onChange={handleChange}
            onKeyDown={handleKeyDown}
          />
        </div>
        {shownError && (
          <p className="text-sm text-destructive" role="alert">
            {shownError.message}
          </p>
        )}
        {!listError && status && <p className="px-3 text-sm text-muted-foreground">{status}</p>}
        <ul
          ref={listboxRef}
          aria-label="Tasks"
          className="-mx-2 max-h-80 overflow-y-auto empty:hidden"
          id={listboxId}
          role="listbox"
        >
          {tasks.map((task, index) => (
            <Option
              key={task.id}
              id={optionId(task)}
              isActive={task.id === activeTask?.id}
              lifeArea={lifeAreas.find(({ id }) => id === task.lifeAreaId)}
              task={task}
              onHover={() => setActiveIndex(index)}
              onPick={pick}
            />
          ))}
        </ul>
        {hasMore && (
          <p className="text-xs text-muted-foreground">
            Showing the first {tasks.length}. Keep typing to narrow it down.
          </p>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default TaskPicker;
