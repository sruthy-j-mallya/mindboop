import type { Active, Over } from "@dnd-kit/core";

import type { Task, TaskPlace } from "@/apis/types";

// Those still to do first, then the completed ones, each in the order they were put in.
export const sortSubtasks = (subtasks: Task[]) => [
  ...subtasks.filter(({ isCompleted }) => !isCompleted),
  ...subtasks.filter(({ isCompleted }) => isCompleted),
];

// Each subtask row passes its title as sortable data, so announcements can name it.
export const titleOf = ({ data }: Active | Over): string => data.current?.title;

// Where a subtask dragged from `from` to `to` goes: after the one it lands on when moved down, before it when moved up.
export const getMovePlace = (target: Task, from: number, to: number): TaskPlace =>
  from < to ? { afterId: target.id } : { beforeId: target.id };
