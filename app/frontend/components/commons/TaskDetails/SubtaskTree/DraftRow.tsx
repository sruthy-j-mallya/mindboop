import { type ChangeEvent, type FocusEvent, type KeyboardEvent, useRef, useState } from "react";

import { Checkbox } from "@/components/ui/checkbox";
import { useCreateTask } from "@/hooks/reactQuery/useTasksApi";

type DraftRowProps = { parentId: string; onClose: () => void };

// A new subtask row at the end of the tree, opened from the task's menu. Enter adds the subtask and clears the row for
// the next one; leaving it with a title adds it and closes the row; Escape, or leaving it empty, closes it. The server
// puts the subtask in its parent's area.
const DraftRow = ({ parentId, onClose }: DraftRowProps) => {
  const [title, setTitle] = useState("");
  // The row can blur as it unmounts, after Escape has already closed it.
  const isClosedRef = useRef(false);
  // Set while a subtask saved on leaving the row is on its way, so Enter can't add it a second time.
  const isSavingOnLeaveRef = useRef(false);
  const { mutate: createTask, error } = useCreateTask();

  const close = () => {
    isClosedRef.current = true;
    onClose();
  };

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => setTitle(event.target.value);

  // A failed subtask comes back into the row, if nothing new has been typed there yet.
  const addAndContinue = (text: string) => {
    setTitle("");
    const handleError = () => setTitle((current) => current || text);
    createTask({ title: text, parentId }, { onError: handleError });
  };

  // The row stays open until the subtask is saved, so a failure shows here with the title still in it.
  const handleBlur = (event: FocusEvent<HTMLInputElement>) => {
    if (isClosedRef.current || isSavingOnLeaveRef.current) return;

    const text = event.target.value.trim();
    if (!text) return close();

    isSavingOnLeaveRef.current = true;
    const handleSettled = () => (isSavingOnLeaveRef.current = false);
    createTask({ title: text, parentId }, { onSuccess: close, onSettled: handleSettled });
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Escape") {
      // Closes the row, not the popover or dialog around the pane.
      event.stopPropagation();
      close();
    }
    if (event.key !== "Enter") return;

    event.preventDefault();
    const text = title.trim();
    if (text && !isSavingOnLeaveRef.current) addAndContinue(text);
  };

  return (
    <li className="flex flex-col">
      <div className="flex items-center gap-2 rounded-md py-1 pr-2">
        {/* Hold the handle's and chevron's places, so the new row lines up with the saved ones. */}
        <span aria-hidden className="-mr-2 w-4 shrink-0" />
        <span aria-hidden className="-ml-1 size-6 shrink-0" />
        <Checkbox disabled aria-hidden tabIndex={-1} />
        <input
          autoFocus
          aria-label="New subtask"
          autoComplete="off"
          className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          placeholder="Add a subtask"
          value={title}
          onBlur={handleBlur}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
        />
      </div>
      {error && (
        <p className="pl-8 text-sm text-destructive" role="alert">
          {error.message}
        </p>
      )}
    </li>
  );
};

export default DraftRow;
