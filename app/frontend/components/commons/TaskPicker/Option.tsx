import { cn } from "cn";
import { Inbox } from "lucide-react";
import type { MouseEvent } from "react";

import type { LifeArea, Task } from "@/apis/types";
import LifeAreaBadge from "@/components/commons/LifeArea/Badge";

type OptionProps = {
  id: string;
  task: Task;
  // The area the task is in; without one, it's in the Inbox.
  lifeArea?: LifeArea;
  isActive: boolean;
  onPick: (task: Task) => void;
  onHover: () => void;
};

// Keeps focus in the search field, so it doesn't blur before the click lands.
const keepFocus = (event: MouseEvent) => event.preventDefault();

// A task to pick, with the area it's in beside it.
const Option = ({ id, task, lifeArea, isActive, onPick, onHover }: OptionProps) => {
  const handleClick = () => onPick(task);

  return (
    <li
      aria-selected={isActive}
      id={id}
      role="option"
      className={cn(
        "flex cursor-default items-center gap-3 rounded-md px-3 py-2 text-sm",
        isActive && "bg-accent text-accent-foreground",
      )}
      onClick={handleClick}
      onMouseDown={keepFocus}
      onMouseMove={onHover}
    >
      <span className="min-w-0 flex-1 truncate">{task.title}</span>
      <span className="flex max-w-40 shrink-0 items-center gap-1.5 text-xs text-muted-foreground">
        {lifeArea ? (
          <LifeAreaBadge className="size-5 text-xs" color={lifeArea.color} emoji={lifeArea.emoji} />
        ) : (
          <Inbox aria-hidden className="size-3.5" />
        )}
        <span className="truncate">{lifeArea?.name ?? "Inbox"}</span>
      </span>
    </li>
  );
};

export default Option;
